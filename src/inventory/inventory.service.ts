import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdjustStockInput,
  CreateIngredientInput,
  SetLowStockThresholdInput,
  SetProductIngredientsInput,
} from './dto/inventory.inputs';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  listIngredients() {
    return this.prisma.ingredient.findMany({ orderBy: { name: 'asc' } });
  }

  listMovements(ingredientId?: string) {
    return this.prisma.stockMovement.findMany({
      where: ingredientId ? { ingredientId } : {},
      include: { ingredient: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  listLowStockNotifications() {
    return this.prisma.lowStockNotification.findMany({
      where: { isRead: false },
      include: { ingredient: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createIngredient(input: CreateIngredientInput) {
    const stock = new Prisma.Decimal(input.initialStock);
    const threshold = new Prisma.Decimal(input.lowStockAt);
    return this.prisma.$transaction(async (tx) => {
      const ingredient = await tx.ingredient.create({
        data: {
          name: input.name.trim(),
          unit: input.unit.trim(),
          stockQuantity: stock,
          lowStockAt: threshold,
        },
      });
      if (stock.lte(threshold)) {
        await this.createLowStockNotification(tx, ingredient);
      }
      return ingredient;
    });
  }

  async adjustStock(input: AdjustStockInput) {
    if (input.quantity === 0) {
      throw new BadRequestException('Stock adjustment cannot be zero');
    }
    return this.prisma.$transaction(async (tx) => {
      const ingredient = await tx.ingredient.findUnique({
        where: { id: input.ingredientId },
      });
      if (!ingredient) throw new NotFoundException('Ingredient not found');
      const quantity = new Prisma.Decimal(input.quantity);
      const nextStock = ingredient.stockQuantity.add(quantity);
      if (nextStock.lt(0)) {
        throw new BadRequestException('Stock cannot become negative');
      }
      const updated = await tx.ingredient.update({
        where: { id: ingredient.id },
        data: { stockQuantity: nextStock },
      });
      const movement = await tx.stockMovement.create({
        data: {
          ingredientId: ingredient.id,
          quantity,
          reason: input.reason.trim(),
        },
      });
      if (updated.stockQuantity.lte(updated.lowStockAt)) {
        await this.createLowStockNotification(tx, updated);
      }
      return { ingredient: updated, movement };
    });
  }

  async setLowStockThreshold(input: SetLowStockThresholdInput) {
    const ingredient = await this.prisma.ingredient.update({
      where: { id: input.ingredientId },
      data: { lowStockAt: new Prisma.Decimal(input.threshold) },
    });
    if (ingredient.stockQuantity.lte(ingredient.lowStockAt)) {
      await this.createLowStockNotification(this.prisma, ingredient);
    }
    return ingredient;
  }

  async setProductIngredients(input: SetProductIngredientsInput) {
    const ingredientIds = input.ingredients.map(
      ({ ingredientId }) => ingredientId,
    );
    if (new Set(ingredientIds).size !== ingredientIds.length) {
      throw new BadRequestException('Duplicate ingredient IDs are not allowed');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.product.findUniqueOrThrow({ where: { id: input.productId } });
      const historicalUsage = await tx.orderIngredientUsage.count({
        where: { productId: input.productId },
      });
      if (historicalUsage > 0) {
        throw new BadRequestException(
          'Ingredients cannot be changed after they have been used by an order',
        );
      }
      await tx.productIngredient.deleteMany({
        where: { productId: input.productId },
      });
      if (input.ingredients.length) {
        await tx.productIngredient.createMany({
          data: input.ingredients.map(({ ingredientId, quantity }) => ({
            productId: input.productId,
            ingredientId,
            quantity: new Prisma.Decimal(quantity),
          })),
        });
      }
      return tx.product.findUniqueOrThrow({
        where: { id: input.productId },
        include: { ingredients: { include: { ingredient: true } } },
      });
    });
  }

  private createLowStockNotification(
    tx: Prisma.TransactionClient | PrismaService,
    ingredient: {
      id: string;
      name: string;
      stockQuantity: Prisma.Decimal;
      unit: string;
    },
  ) {
    return tx.lowStockNotification.create({
      data: {
        ingredientId: ingredient.id,
        message: `${ingredient.name} is low: ${ingredient.stockQuantity.toString()} ${ingredient.unit} remaining`,
      },
    });
  }
}
