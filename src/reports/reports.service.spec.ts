import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  it('creates UTC daily boundaries and counts only completed sales', async () => {
    const count = jest
      .fn<
        (args: {
          where: {
            status: OrderStatus;
            createdAt: { gte: Date; lt: Date };
          };
        }) => Promise<number>
      >()
      .mockResolvedValue(3);
    const aggregate = jest
      .fn()
      .mockResolvedValue({ _sum: { total: new Prisma.Decimal('42.50') } });
    const service = new ReportsService({
      order: { count, aggregate },
    } as unknown as PrismaService);
    await expect(
      service.dailySales(new Date('2026-12-01T18:00:00Z')),
    ).resolves.toEqual({
      orderCount: 3,
      revenue: '42.50',
    });
    const calls = count.mock.calls as unknown as Array<
      [{ where: { status: OrderStatus; createdAt: { gte: Date; lt: Date } } }]
    >;
    const where = calls[0][0].where;
    expect(where.status).toBe(OrderStatus.COMPLETED);
    expect(where.createdAt.gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(where.createdAt.lt.toISOString()).toBe('2026-12-02T00:00:00.000Z');
  });

  it('bounds report limits and date ranges before hitting the database', async () => {
    const service = new ReportsService({} as PrismaService);
    await expect(
      service.bestSellingProducts(new Date(), new Date(), 101),
    ).rejects.toThrow(RangeError);
    await expect(
      service.bestSellingProducts(
        new Date('2026-12-02'),
        new Date('2026-12-01'),
      ),
    ).rejects.toThrow(RangeError);
  });

  it('rejects invalid monthly periods', async () => {
    const service = new ReportsService({} as PrismaService);
    await expect(service.monthlyRevenue(2026, 13)).rejects.toThrow(RangeError);
  });

  it('uses a bounded database query for threshold-based low stock', async () => {
    const raw = jest.fn().mockResolvedValue([]);
    const service = new ReportsService({
      $queryRaw: raw,
    } as unknown as PrismaService);
    await service.lowStockReport(25);
    expect(raw).toHaveBeenCalledTimes(1);
  });
});
