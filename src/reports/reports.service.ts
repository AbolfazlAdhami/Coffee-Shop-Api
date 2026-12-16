import { Injectable } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async dailySales(date: Date) {
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return this.salesSummary(start, end);
  }

  async monthlyRevenue(year: number, month: number) {
    if (!Number.isInteger(year) || year < 2000 || year > 2200)
      throw new RangeError('Year must be between 2000 and 2200');
    if (!Number.isInteger(month) || month < 1 || month > 12)
      throw new RangeError('Month must be between 1 and 12');
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));
    return this.salesSummary(start, end);
  }

  async bestSellingProducts(from: Date, to: Date, limit = 10) {
    const range = this.dateRange(from, to);
    return this.prisma.orderItem.groupBy({
      by: ['productId', 'productName'],
      where: {
        order: {
          status: OrderStatus.COMPLETED,
          createdAt: { gte: range.from, lt: range.to },
        },
      },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: this.limit(limit),
    });
  }

  async orderStatistics(from: Date, to: Date) {
    const range = this.dateRange(from, to);
    const [total, byStatus, totalRevenue] = await Promise.all([
      this.prisma.order.count({
        where: { createdAt: { gte: range.from, lt: range.to } },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { createdAt: { gte: range.from, lt: range.to } },
        _count: { _all: true },
      }),
      this.prisma.order.aggregate({
        where: {
          status: OrderStatus.COMPLETED,
          createdAt: { gte: range.from, lt: range.to },
        },
        _sum: { total: true },
      }),
    ]);
    return {
      total,
      byStatus: byStatus.map(({ status, _count }) => ({
        status,
        count: _count._all,
      })),
      completedRevenue: totalRevenue._sum.total?.toFixed(2) ?? '0.00',
    };
  }

  async inventoryReport(limit = 100) {
    const ingredients = await this.prisma.ingredient.findMany({
      orderBy: [{ stockQuantity: 'asc' }, { name: 'asc' }],
      take: this.limit(limit),
    });
    return ingredients.map((ingredient) => ({
      ...ingredient,
      isLowStock: ingredient.stockQuantity.lte(ingredient.lowStockAt),
    }));
  }

  async lowStockReport(limit = 100) {
    const boundedLimit = this.limit(limit);
    return this.prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        unit: string;
        stockQuantity: Prisma.Decimal;
        lowStockAt: Prisma.Decimal;
        isLowStock: boolean;
      }>
    >`
      SELECT id, name, unit, stock_quantity AS "stockQuantity",
             low_stock_at AS "lowStockAt", TRUE AS "isLowStock"
      FROM ingredients
      WHERE stock_quantity <= low_stock_at
      ORDER BY stock_quantity ASC, name ASC
      LIMIT ${boundedLimit}
    `;
  }

  private async salesSummary(from: Date, to: Date) {
    const [count, revenue] = await Promise.all([
      this.prisma.order.count({
        where: {
          status: OrderStatus.COMPLETED,
          createdAt: { gte: from, lt: to },
        },
      }),
      this.prisma.order.aggregate({
        where: {
          status: OrderStatus.COMPLETED,
          createdAt: { gte: from, lt: to },
        },
        _sum: { total: true },
      }),
    ]);
    return {
      orderCount: count,
      revenue: revenue._sum.total?.toFixed(2) ?? '0.00',
    };
  }

  private dateRange(from: Date, to: Date) {
    if (
      !Number.isFinite(from.getTime()) ||
      !Number.isFinite(to.getTime()) ||
      from >= to
    )
      throw new RangeError('Report date range is invalid');
    return { from, to };
  }

  private limit(value: number) {
    if (!Number.isInteger(value) || value < 1 || value > 100)
      throw new RangeError('Report limit must be between 1 and 100');
    return value;
  }
}
