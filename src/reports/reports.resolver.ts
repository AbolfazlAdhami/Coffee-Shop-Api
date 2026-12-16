import { UseGuards } from '@nestjs/common';
import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles/roles.guard';
import {
  BestSellerObject,
  DailySalesObject,
  InventoryReportObject,
  OrderStatisticsObject,
} from './reports.types';
import { ReportsService } from './reports.service';

@Resolver()
@UseGuards(GqlAuthGuard, RolesGuard)
@Roles(Role.EMPLOYEE, Role.MANAGER, Role.ADMIN)
export class ReportsResolver {
  constructor(private readonly reports: ReportsService) {}

  @Query(() => DailySalesObject)
  dailySales(@Args('date', { type: () => Date }) date: Date) {
    return this.reports.dailySales(date);
  }

  @Query(() => DailySalesObject)
  monthlyRevenue(
    @Args('year', { type: () => Int }) year: number,
    @Args('month', { type: () => Int }) month: number,
  ) {
    return this.reports.monthlyRevenue(year, month);
  }

  @Query(() => [BestSellerObject])
  bestSellingProducts(
    @Args('from', { type: () => Date }) from: Date,
    @Args('to', { type: () => Date }) to: Date,
    @Args('limit', { type: () => Int, nullable: true }) limit = 10,
  ) {
    return this.reports.bestSellingProducts(from, to, limit).then((rows) =>
      rows.map((row) => ({
        productId: row.productId,
        productName: row.productName,
        quantitySold: row._sum.quantity ?? 0,
        revenue: row._sum.lineTotal?.toFixed(2) ?? '0.00',
      })),
    );
  }

  @Query(() => OrderStatisticsObject)
  orderStatistics(
    @Args('from', { type: () => Date }) from: Date,
    @Args('to', { type: () => Date }) to: Date,
  ) {
    return this.reports.orderStatistics(from, to);
  }

  @Query(() => [InventoryReportObject])
  inventoryReport(
    @Args('limit', { type: () => Int, nullable: true }) limit = 100,
  ) {
    return this.reports.inventoryReport(limit);
  }

  @Query(() => [InventoryReportObject])
  lowStockReport(
    @Args('limit', { type: () => Int, nullable: true }) limit = 100,
  ) {
    return this.reports.lowStockReport(limit);
  }
}
