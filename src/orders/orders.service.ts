import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, Prisma, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderInput } from './dto/create-order.input';
import { UpdateOrderStatusInput } from './dto/update-order-status.input';

const orderInclude = { items: true } as const;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  listHistory(user: User) {
    return this.prisma.order.findMany({
      where: ['EMPLOYEE', 'MANAGER', 'ADMIN'].includes(user.role)
        ? {}
        : { userId: user.id },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  listHistoryPage(user: User, afterId?: string, take = 50) {
    if (!Number.isInteger(take) || take < 1 || take > 100)
      throw new BadRequestException(
        'Order page size must be between 1 and 100',
      );
    return this.prisma.order.findMany({
      where: {
        ...(user.role === 'EMPLOYEE' ||
        user.role === 'MANAGER' ||
        user.role === 'ADMIN'
          ? {}
          : { userId: user.id }),
        ...(afterId ? { id: { lt: afterId } } : {}),
      },
      include: orderInclude,
      orderBy: { id: 'desc' },
      take,
    });
  }

  async getOrder(user: User, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
    if (!order) throw new NotFoundException('Order not found');
    if (
      !['EMPLOYEE', 'MANAGER', 'ADMIN'].includes(user.role) &&
      order.userId !== user.id
    ) {
      throw new ForbiddenException('You may only view your own orders');
    }
    return order;
  }

  async createOrder(user: User, input: CreateOrderInput) {
    if (user.role !== 'CUSTOMER') {
      throw new ForbiddenException(
        'Only customer accounts can create customer orders',
      );
    }
    if (input.items.length === 0)
      throw new BadRequestException('An order must contain at least one item');
    const quantities = new Map<string, number>();
    for (const item of input.items)
      quantities.set(
        item.productId,
        (quantities.get(item.productId) ?? 0) + item.quantity,
      );

    return this.prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: {
          id: { in: [...quantities.keys()] },
          isAvailable: true,
          category: { isActive: true },
        },
        include: { ingredients: { include: { ingredient: true } } },
      });
      if (products.length !== quantities.size)
        throw new NotFoundException('One or more products are unavailable');

      const lines = products.map((product) => {
        const quantity = quantities.get(product.id)!;
        const unitPrice = product.price;
        return {
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice,
          lineTotal: unitPrice.mul(quantity),
          requirements: product.ingredients.map((link) => ({
            ingredientId: link.ingredientId,
            quantity: link.quantity.mul(quantity),
            ingredientName: link.ingredient.name,
            unit: link.ingredient.unit,
            lowStockAt: link.ingredient.lowStockAt,
          })),
        };
      });
      const total = lines.reduce(
        (sum, line) => sum.add(line.lineTotal),
        new Prisma.Decimal(0),
      );
      const order = await tx.order.create({
        data: {
          userId: user.id,
          total,
          items: {
            create: lines.map(({ requirements, ...line }) => ({
              product: { connect: { id: line.productId } },
              productName: line.productName,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              lineTotal: line.lineTotal,
              ingredientUsage: {
                create: requirements.map((requirement) => ({
                  ingredientId: requirement.ingredientId,
                  productId: line.productId,
                  quantity: requirement.quantity,
                })),
              },
            })),
          },
        },
        include: orderInclude,
      });

      const ingredientTotals = new Map<
        string,
        {
          quantity: Prisma.Decimal;
          name: string;
          unit: string;
          lowStockAt: Prisma.Decimal;
        }
      >();
      for (const requirement of lines.flatMap((line) => line.requirements)) {
        const current = ingredientTotals.get(requirement.ingredientId);
        ingredientTotals.set(requirement.ingredientId, {
          quantity: (current?.quantity ?? new Prisma.Decimal(0)).add(
            requirement.quantity,
          ),
          name: requirement.ingredientName,
          unit: requirement.unit,
          lowStockAt: requirement.lowStockAt,
        });
      }
      for (const [ingredientId, requirement] of ingredientTotals) {
        const result = await tx.ingredient.updateMany({
          where: {
            id: ingredientId,
            stockQuantity: { gte: requirement.quantity },
          },
          data: { stockQuantity: { decrement: requirement.quantity } },
        });
        if (result.count !== 1)
          throw new BadRequestException(
            `Insufficient stock for ${requirement.name}`,
          );
        const updated = await tx.ingredient.findUniqueOrThrow({
          where: { id: ingredientId },
        });
        await tx.stockMovement.create({
          data: {
            ingredientId,
            quantity: requirement.quantity.negated(),
            reason: `Order ${order.id}`,
          },
        });
        if (updated.stockQuantity.lte(updated.lowStockAt)) {
          await tx.lowStockNotification.create({
            data: {
              ingredientId,
              message: `${requirement.name} is low: ${updated.stockQuantity.toString()} ${requirement.unit} remaining`,
            },
          });
        }
      }
      return order;
    });
  }

  async updateStatus(actor: User, input: UpdateOrderStatusInput) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM orders WHERE id = ${input.orderId}::uuid FOR UPDATE
      `;
      if (rows.length === 0) throw new NotFoundException('Order not found');
      const order = await tx.order.findUnique({
        where: { id: input.orderId },
        include: orderInclude,
      });
      if (!order) throw new NotFoundException('Order not found');
      if (
        order.status === OrderStatus.CANCELLED ||
        order.status === OrderStatus.COMPLETED
      ) {
        throw new BadRequestException('This order can no longer be changed');
      }
      if (actor.role === 'CUSTOMER') {
        if (input.status !== OrderStatus.CANCELLED) {
          throw new ForbiddenException(
            'Customers may only cancel their own orders',
          );
        }
        if (order.userId !== actor.id) {
          throw new ForbiddenException(
            'Customers may only cancel their own orders',
          );
        }
        if (
          order.status !== OrderStatus.PENDING &&
          order.status !== OrderStatus.CONFIRMED
        ) {
          throw new BadRequestException(
            'Customer cancellation is not allowed at this order status',
          );
        }
        if (
          input.cancellationReason &&
          input.cancellationReason !== 'Cancelled by customer'
        ) {
          throw new ForbiddenException(
            'Customers cannot set staff cancellation reasons',
          );
        }
      } else {
        if (!['EMPLOYEE', 'MANAGER', 'ADMIN'].includes(actor.role)) {
          throw new ForbiddenException('This account cannot manage orders');
        }
        const allowedTransitions: Partial<Record<OrderStatus, OrderStatus[]>> =
          {
            [OrderStatus.PENDING]: [
              OrderStatus.CONFIRMED,
              OrderStatus.CANCELLED,
            ],
            [OrderStatus.CONFIRMED]: [
              OrderStatus.PREPARING,
              OrderStatus.CANCELLED,
            ],
            [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
            [OrderStatus.READY]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
          };
        if (!allowedTransitions[order.status]?.includes(input.status)) {
          throw new BadRequestException('Invalid order status transition');
        }
        if (
          input.status === OrderStatus.CANCELLED &&
          !input.cancellationReason?.trim()
        ) {
          throw new BadRequestException('Cancellation reason is required');
        }
      }
      if (input.status === OrderStatus.CANCELLED) {
        const totals = new Map<string, Prisma.Decimal>();
        const ingredientInfo = new Map<
          string,
          { name: string; unit: string }
        >();
        const usages = await tx.orderIngredientUsage.findMany({
          where: { orderItemId: { in: order.items.map((item) => item.id) } },
          include: { ingredient: true },
        });
        for (const usage of usages) {
          totals.set(
            usage.ingredientId,
            (totals.get(usage.ingredientId) ?? new Prisma.Decimal(0)).add(
              usage.quantity,
            ),
          );
          ingredientInfo.set(usage.ingredientId, {
            name: usage.ingredient.name,
            unit: usage.ingredient.unit,
          });
        }
        for (const [ingredientId, quantity] of totals) {
          const ingredient = await tx.ingredient.update({
            where: { id: ingredientId },
            data: { stockQuantity: { increment: quantity } },
          });
          await tx.stockMovement.create({
            data: {
              ingredientId,
              quantity,
              reason: `Order ${order.id} cancelled`,
            },
          });
          if (ingredient.stockQuantity.lte(ingredient.lowStockAt)) {
            const info = ingredientInfo.get(ingredientId)!;
            await tx.lowStockNotification.create({
              data: {
                ingredientId,
                message: `${info.name} remains low at ${ingredient.stockQuantity.toString()} ${info.unit}`,
              },
            });
          }
        }
      }
      return tx.order.update({
        where: { id: order.id },
        data: {
          status: input.status,
          ...(input.status === OrderStatus.CANCELLED
            ? {
                cancellationReason:
                  input.cancellationReason?.trim() || 'Cancelled by customer',
              }
            : {}),
        },
        include: orderInclude,
      });
    });
  }
}
