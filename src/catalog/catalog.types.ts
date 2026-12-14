import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class CategoryObject {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field()
  isActive!: boolean;
}

@ObjectType()
export class ProductObject {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field()
  price!: string;

  @Field()
  isAvailable!: boolean;

  @Field()
  categoryId!: string;

  @Field(() => CategoryObject)
  category!: CategoryObject;
}
