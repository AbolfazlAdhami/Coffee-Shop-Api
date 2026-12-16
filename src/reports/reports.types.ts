import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { OrderStatus } from '@prisma/client';

registerEnumType(OrderStatus, { name: 'ReportOrderStatus' });

@ObjectType()
export class DailySalesObject {
  @Field(() => Int) orderCount!: number;
  @Field() revenue!: string;
}

@ObjectType()
export class BestSellerObject {
  @Field() productId!: string;
  @Field() productName!: string;
  @Field(() => Int) quantitySold!: number;
  @Field() revenue!: string;
}

@ObjectType()
export class OrderStatusCountObject {
  @Field(() => OrderStatus, { name: 'orderStatus' }) status!: OrderStatus;
  @Field(() => Int) count!: number;
}

@ObjectType()
export class OrderStatisticsObject {
  @Field(() => Int) total!: number;
  @Field(() => [OrderStatusCountObject]) byStatus!: OrderStatusCountObject[];
  @Field() completedRevenue!: string;
}

@ObjectType()
export class InventoryReportObject {
  @Field() id!: string;
  @Field() name!: string;
  @Field() unit!: string;
  @Field() stockQuantity!: string;
  @Field() lowStockAt!: string;
  @Field() isLowStock!: boolean;
}
