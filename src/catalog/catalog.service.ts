import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryInput } from './dto/create-category.input';
import { UpdateCategoryInput } from './dto/update-category.input';
import { CreateProductInput } from './dto/create-product.input';
import { UpdateProductInput } from './dto/update-product.input';
import { ProductFilterInput } from './dto/product-filter.input';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createCategory(input: CreateCategoryInput) {
    try {
      return await this.prisma.category.create({
        data: {
          name: input.name.trim(),
          description: input.description?.trim() || null,
        },
      });
    } catch (error) {
      this.throwForMutation(error, 'Category name is already in use');
    }
  }

  async updateCategory(input: UpdateCategoryInput) {
    try {
      return await this.prisma.category.update({
        where: { id: input.id },
        data: {
          ...(input.name === undefined ? {} : { name: input.name.trim() }),
          ...(input.description === undefined
            ? {}
            : { description: input.description.trim() || null }),
        },
      });
    } catch (error) {
      this.throwForMutation(error, 'Category name is already in use');
    }
  }

  async setCategoryActive(id: string, isActive: boolean) {
    try {
      return await this.prisma.category.update({
        where: { id },
        data: { isActive },
      });
    } catch (error) {
      this.throwForMutation(error, 'Category name is already in use');
    }
  }

  async listProducts(filter: ProductFilterInput) {
    const search = filter.search?.trim();
    const skip = filter.skip ?? 0;
    const take = filter.take ?? 50;
    return this.prisma.product.findMany({
      where: {
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                {
                  description: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              ],
            }
          : {}),
        ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
        ...(filter.isAvailable === undefined
          ? { isAvailable: true }
          : { isAvailable: filter.isAvailable }),
        category: { isActive: true },
      },
      include: { category: true },
      orderBy: { name: 'asc' },
      skip,
      take,
    });
  }

  async listProductsCursor(filter: {
    search?: string;
    categoryId?: string;
    isAvailable?: boolean;
    afterName?: string;
    afterId?: string;
    take?: number;
  }) {
    const take = filter.take ?? 50;
    if (!Number.isInteger(take) || take < 1 || take > 100)
      throw new RangeError('Product page size must be between 1 and 100');
    const search = filter.search?.trim();
    const searchConditions = search
      ? [
          { name: { contains: search, mode: 'insensitive' as const } },
          { description: { contains: search, mode: 'insensitive' as const } },
        ]
      : [];
    const cursorConditions =
      filter.afterName && filter.afterId
        ? [
            { name: { gt: filter.afterName } },
            { name: filter.afterName, id: { gt: filter.afterId } },
          ]
        : [];
    return this.prisma.product.findMany({
      where: {
        ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
        ...(filter.isAvailable === undefined
          ? { isAvailable: true }
          : { isAvailable: filter.isAvailable }),
        ...(searchConditions.length || cursorConditions.length
          ? {
              AND: [
                ...(searchConditions.length ? [{ OR: searchConditions }] : []),
                ...(cursorConditions.length ? [{ OR: cursorConditions }] : []),
              ],
            }
          : {}),
        category: { isActive: true },
      },
      include: { category: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take,
    });
  }

  async createProduct(input: CreateProductInput) {
    try {
      return await this.prisma.product.create({
        data: {
          name: input.name.trim(),
          description: input.description?.trim() || null,
          price: new Prisma.Decimal(input.price),
          categoryId: input.categoryId,
        },
        include: { category: true },
      });
    } catch (error) {
      this.throwForMutation(error, 'Invalid category or duplicate product');
    }
  }

  async updateProduct(input: UpdateProductInput) {
    try {
      return await this.prisma.product.update({
        where: { id: input.id },
        data: {
          ...(input.name === undefined ? {} : { name: input.name.trim() }),
          ...(input.description === undefined
            ? {}
            : { description: input.description.trim() || null }),
          ...(input.price === undefined
            ? {}
            : { price: new Prisma.Decimal(input.price) }),
          ...(input.categoryId === undefined
            ? {}
            : { categoryId: input.categoryId }),
        },
        include: { category: true },
      });
    } catch (error) {
      this.throwForMutation(error, 'Invalid category or duplicate product');
    }
  }

  async setProductAvailability(id: string, isAvailable: boolean) {
    try {
      return await this.prisma.product.update({
        where: { id },
        data: { isAvailable },
        include: { category: true },
      });
    } catch (error) {
      this.throwForMutation(error, 'Invalid product or category');
    }
  }

  private throwForMutation(error: unknown, conflictMessage: string): never {
    const code: unknown =
      typeof error === 'object' && error !== null
        ? Reflect.get(error, 'code')
        : undefined;
    if (code === 'P2025') throw new NotFoundException('Record not found');
    if (code === 'P2002') throw new ConflictException(conflictMessage);
    if (code === 'P2003') throw new NotFoundException('Category not found');
    throw error;
  }
}
