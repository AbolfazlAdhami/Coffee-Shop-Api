import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class IngredientObject {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field()
  unit!: string;

  @Field(() => String)
  stockQuantity!: string;

  @Field(() => String)
  lowStockAt!: string;
}

@ObjectType()
export class StockMovementObject {
  @Field(() => ID)
  id!: string;

  @Field()
  ingredientId!: string;

  @Field(() => String)
  quantity!: string;

  @Field()
  reason!: string;

  @Field()
  createdAt!: Date;
}

@ObjectType()
export class LowStockNotificationObject {
  @Field(() => ID)
  id!: string;

  @Field()
  ingredientId!: string;

  @Field()
  message!: string;

  @Field()
  isRead!: boolean;

  @Field()
  createdAt!: Date;
}
