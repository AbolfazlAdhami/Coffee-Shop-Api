import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  let service: InventoryService;
  let prisma: Record<string, jest.Mock>;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(),
      ingredient: jest.fn(),
      stockMovement: jest.fn(),
      lowStockNotification: jest.fn(),
      product: jest.fn(),
      productIngredient: jest.fn(),
      orderIngredientUsage: jest.fn(),
    };
    service = new InventoryService(prisma as unknown as PrismaService);
  });

  it('rejects zero stock movements before opening a transaction', async () => {
    await expect(
      service.adjustStock({
        ingredientId: '00000000-0000-4000-8000-000000000001',
        quantity: 0,
        reason: 'correction',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate ingredient links', async () => {
    await expect(
      service.setProductIngredients({
        productId: '00000000-0000-4000-8000-000000000001',
        ingredients: [
          { ingredientId: '00000000-0000-4000-8000-000000000002', quantity: 1 },
          { ingredientId: '00000000-0000-4000-8000-000000000002', quantity: 2 },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records an adjustment transactionally and rejects negative resulting stock', async () => {
    const tx = {
      product: { findUniqueOrThrow: jest.fn() },
      orderIngredientUsage: { count: jest.fn() },
      ingredient: { findUnique: jest.fn(), update: jest.fn() },
      stockMovement: { create: jest.fn() },
      lowStockNotification: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    tx.ingredient.findUnique.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      stockQuantity: new Prisma.Decimal(1),
      lowStockAt: new Prisma.Decimal(0),
      name: 'Beans',
      unit: 'kg',
    });

    await expect(
      service.adjustStock({
        ingredientId: '00000000-0000-4000-8000-000000000001',
        quantity: -2,
        reason: 'waste',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.ingredient.update).not.toHaveBeenCalled();
  });

  it('refuses to rewrite product ingredients referenced by an order snapshot', async () => {
    const tx = {
      product: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'product' }),
      },
      orderIngredientUsage: { count: jest.fn().mockResolvedValue(1) },
      productIngredient: { deleteMany: jest.fn(), createMany: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );

    await expect(
      service.setProductIngredients({
        productId: '00000000-0000-4000-8000-000000000001',
        ingredients: [
          { ingredientId: '00000000-0000-4000-8000-000000000002', quantity: 1 },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.productIngredient.deleteMany).not.toHaveBeenCalled();
  });
});
