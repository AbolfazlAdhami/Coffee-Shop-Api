import { Field, ID, InputType } from '@nestjs/graphql';
import {
  IsNumber,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

@InputType()
export class CreateIngredientInput {
  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  unit!: string;

  @Field(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(999999999)
  initialStock!: number;

  @Field(() => Number, { defaultValue: 0 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  lowStockAt = 0;
}

@InputType()
export class AdjustStockInput {
  @Field(() => ID)
  @IsUUID()
  ingredientId!: string;

  @Field(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(-999999999)
  @Max(999999999)
  quantity!: number;

  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  reason!: string;
}

@InputType()
export class SetLowStockThresholdInput {
  @Field(() => ID)
  @IsUUID()
  ingredientId!: string;

  @Field(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  threshold!: number;
}

@InputType()
export class SetProductIngredientsInput {
  @Field(() => ID)
  @IsUUID()
  productId!: string;

  @Field(() => [IngredientQuantityInput])
  ingredients!: IngredientQuantityInput[];
}

@InputType()
export class IngredientQuantityInput {
  @Field(() => ID)
  @IsUUID()
  ingredientId!: string;

  @Field(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(999999999)
  quantity!: number;
}
