import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { OrderStatus } from '@prisma/client';

registerEnumType(OrderStatus, { name: 'OrderStatus' });

@ObjectType()
export class OrderItemObject {
  @Field(() => ID) id!: string;
  @Field() productName!: string;
  @Field(() => String) unitPrice!: string;
  @Field(() => Int) quantity!: number;
  @Field(() => String) lineTotal!: string;
}

@ObjectType()
export class OrderObject {
  @Field(() => ID) id!: string;
  @Field() userId!: string;
  @Field(() => OrderStatus) status!: OrderStatus;
  @Field(() => String) total!: string;
  @Field(() => String, { nullable: true }) cancellationReason?: string | null;
  @Field(() => Date) updatedAt!: Date;
  @Field() createdAt!: Date;
  @Field(() => [OrderItemObject]) items!: OrderItemObject[];
}
