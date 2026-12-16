import { Field, ID, InputType, Int } from '@nestjs/graphql';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

@InputType()
export class OrderLineInput {
  @Field(() => ID)
  @IsUUID()
  productId!: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(100)
  quantity!: number;
}

@InputType()
export class CreateOrderInput {
  @Field(() => [OrderLineInput])
  @IsArray()
  @ArrayMinSize(1)
  items!: OrderLineInput[];
}
