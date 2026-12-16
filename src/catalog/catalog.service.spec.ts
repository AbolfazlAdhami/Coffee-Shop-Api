import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  let service: CatalogService;
  let lastProductQuery: unknown;
  let prisma: {
    category: { create: jest.Mock; update: jest.Mock; findMany: jest.Mock };
    product: { create: jest.Mock; update: jest.Mock; findMany: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      category: {
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      product: {
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    };
    service = new CatalogService(prisma as unknown as PrismaService);
  });

  it('trims category values and maps duplicate names to conflict', async () => {
    prisma.category.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      service.createCategory({ name: ' Coffee ', description: ' Beans ' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.category.create).toHaveBeenCalledWith({
      data: { name: 'Coffee', description: 'Beans' },
    });
  });

  it('filters public product search to active categories and available items', async () => {
    prisma.product.findMany.mockImplementation((query: unknown) => {
      lastProductQuery = query;
      return Promise.resolve([]);
    });
    await service.listProducts({ search: ' latte ', skip: 0, take: 50 });
    const query = lastProductQuery as {
      where: {
        isAvailable: boolean;
        category: { isActive: boolean };
        AND: Array<{ OR: Array<Record<string, unknown>> }>;
      };
      take: number;
    };
    expect(query.where.isAvailable).toBe(true);
    expect(query.where.category.isActive).toBe(true);
    expect(query.where.OR).toEqual([
      { name: { contains: 'latte', mode: 'insensitive' } },
      { description: { contains: 'latte', mode: 'insensitive' } },
    ]);
    expect(query.take).toBe(50);
  });

  it('maps missing category/product records to not found', async () => {
    prisma.category.update.mockRejectedValue({ code: 'P2025' });
    await expect(
      service.setCategoryActive('missing', false),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('uses a bounded stable cursor for product search pages', async () => {
    let query: unknown;
    prisma.product.findMany.mockImplementation((args: unknown) => {
      query = args;
      return Promise.resolve([]);
    });
    await service.listProductsCursor({ search: ' latte ', take: 25 });
    const cursorQuery = query as {
      where: {
        isAvailable: boolean;
        category: { isActive: boolean };
        OR: Array<Record<string, { contains: string; mode: string }>>;
      };
      orderBy: Array<{ name?: string; id?: string }>;
      take: number;
    };
    expect(cursorQuery.orderBy).toEqual([{ name: 'asc' }, { id: 'asc' }]);
    expect(cursorQuery.take).toBe(25);
    expect(cursorQuery.where.isAvailable).toBe(true);
    expect(cursorQuery.where.category.isActive).toBe(true);
    const searchConditions = (
      cursorQuery.where.AND as unknown as Array<{ OR: unknown[] }>
    )[0].OR;
    expect(searchConditions[0]).toEqual({
      name: { contains: 'latte', mode: 'insensitive' },
    });
  });
});
