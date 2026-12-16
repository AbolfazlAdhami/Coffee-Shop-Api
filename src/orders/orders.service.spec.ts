import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrderStatus, Prisma, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from './orders.service';

const customer = { id: 'customer-1', role: 'CUSTOMER' } as User;
const staff = { id: 'staff-1', role: 'EMPLOYEE' } as User;
const order = {
  id: 'order-1',
  userId: customer.id,
  status: OrderStatus.PENDING,
  items: [{ id: 'item-1' }],
};

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: { $transaction: jest.Mock };

  beforeEach(() => {
    prisma = { $transaction: jest.fn() };
    service = new OrdersService(prisma as unknown as PrismaService);
  });

  it('uses current product prices and transactionally records stock deductions', async () => {
    let capturedOrderData:
      | {
          total: Prisma.Decimal;
          items: {
            create: Array<{
              lineTotal: Prisma.Decimal;
              ingredientUsage: { create: Array<{ quantity: Prisma.Decimal }> };
            }>;
          };
        }
      | undefined;
    const tx = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'product-1',
            name: 'Latte',
            price: new Prisma.Decimal('4.25'),
            ingredients: [
              {
                ingredientId: 'ingredient-1',
                quantity: new Prisma.Decimal('0.2'),
                ingredient: {
                  name: 'Beans',
                  unit: 'kg',
                  stockQuantity: new Prisma.Decimal('2'),
                  lowStockAt: new Prisma.Decimal('0.5'),
                },
              },
            ],
          },
        ]),
      },
      order: {
        create: jest
          .fn()
          .mockImplementation(
            (args: { data: NonNullable<typeof capturedOrderData> }) => {
              capturedOrderData = args.data;
              return { id: 'order-1' };
            },
          ),
      },
      ingredient: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          stockQuantity: new Prisma.Decimal('1.6'),
          lowStockAt: new Prisma.Decimal('0.5'),
        }),
      },
      stockMovement: { create: jest.fn() },
      lowStockNotification: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );

    await service.createOrder(customer, {
      items: [{ productId: 'product-1', quantity: 2 }],
    });

    const data = capturedOrderData!;
    expect(data.total.toString()).toBe('8.5');
    expect(data.items.create[0].lineTotal.toString()).toBe('8.5');
    expect(
      data.items.create[0].ingredientUsage.create[0].quantity.toString(),
    ).toBe('0.4');
    expect(tx.ingredient.updateMany).toHaveBeenCalledTimes(1);
  });

  it('rejects insufficient stock so the order transaction rolls back', async () => {
    const tx = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'product-1',
            name: 'Latte',
            price: new Prisma.Decimal('4.25'),
            ingredients: [
              {
                ingredientId: 'ingredient-1',
                quantity: new Prisma.Decimal('1'),
                ingredient: {
                  name: 'Beans',
                  unit: 'kg',
                  lowStockAt: new Prisma.Decimal(0),
                },
              },
            ],
          },
        ]),
      },
      order: { create: jest.fn() },
      ingredient: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      stockMovement: { create: jest.fn() },
      lowStockNotification: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );

    await expect(
      service.createOrder(customer, {
        items: [{ productId: 'product-1', quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('scopes customer history to the customer', async () => {
    const findMany = jest
      .fn<(args: { where: { userId: string } }) => Promise<never[]>>()
      .mockResolvedValue([]);
    const historyService = new OrdersService({
      order: { findMany },
    } as unknown as PrismaService);
    await historyService.listHistory(customer);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: customer.id } }),
    );
  });

  it('scopes cursor-paginated history and bounds page size', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new OrdersService({
      order: { findMany },
    } as unknown as PrismaService);
    await service.listHistoryPage(customer, undefined, 20);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: customer.id },
        orderBy: { id: 'desc' },
        take: 20,
      }),
    );
    expect(() => service.listHistoryPage(customer, undefined, 101)).toThrow(
      BadRequestException,
    );
  });

  it('only lets customers read their own order detail', async () => {
    const findUnique = jest.fn().mockResolvedValue(order);
    const detailService = new OrdersService({
      order: { findUnique },
    } as unknown as PrismaService);
    await expect(detailService.getOrder(customer, order.id)).resolves.toBe(
      order,
    );
    await expect(
      detailService.getOrder({ ...customer, id: 'another-customer' }, order.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('restores recorded ingredient usage once when a pending order is cancelled', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: order.id }]),
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest
          .fn()
          .mockResolvedValue({ ...order, status: OrderStatus.CANCELLED }),
      },
      orderIngredientUsage: {
        findMany: jest.fn().mockResolvedValue([
          {
            ingredientId: 'ingredient-1',
            quantity: new Prisma.Decimal('0.4'),
            ingredient: { name: 'Beans', unit: 'kg' },
          },
        ]),
      },
      stockMovement: {
        create: jest.fn(),
      },
      ingredient: {
        update: jest.fn().mockResolvedValue({
          stockQuantity: new Prisma.Decimal('1.4'),
          lowStockAt: new Prisma.Decimal('0.2'),
        }),
      },
      lowStockNotification: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );

    await service.updateStatus(customer, {
      orderId: order.id,
      status: OrderStatus.CANCELLED,
      cancellationReason: 'Cancelled by customer',
    });
    expect(tx.ingredient.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { stockQuantity: { increment: new Prisma.Decimal('0.4') } },
      }),
    );
    expect(tx.stockMovement.create).toHaveBeenCalledTimes(1);
    expect(tx.order.update).toHaveBeenCalledTimes(1);
  });

  it('does not let a customer cancel another customer’s order', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: order.id }]),
      order: { findUnique: jest.fn().mockResolvedValue(order) },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    const otherCustomer: User = { ...customer, id: 'other' };
    await expect(
      service.updateStatus(otherCustomer, {
        orderId: order.id,
        status: OrderStatus.CANCELLED,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects invalid staff status transitions', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: order.id }]),
      order: { findUnique: jest.fn().mockResolvedValue(order) },
      stockMovement: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    await expect(
      service.updateStatus(staff, {
        orderId: order.id,
        status: OrderStatus.READY,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects invalid customer status transitions', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: order.id }]),
      order: { findUnique: jest.fn().mockResolvedValue(order) },
      stockMovement: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    await expect(
      service.updateStatus(customer, {
        orderId: order.id,
        status: OrderStatus.CONFIRMED,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses the order row lock before applying transitions', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: order.id }]),
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
        update: jest
          .fn()
          .mockResolvedValue({ ...order, status: OrderStatus.CONFIRMED }),
      },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    await expect(
      service.updateStatus(staff, {
        orderId: order.id,
        status: OrderStatus.CONFIRMED,
      }),
    ).resolves.toBeDefined();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid caller role even if service is invoked directly', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: order.id }]),
      order: { findUnique: jest.fn().mockResolvedValue(order) },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    await expect(
      service.updateStatus({ ...customer, role: 'CUSTOM' } as User, {
        orderId: order.id,
        status: OrderStatus.CONFIRMED,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
