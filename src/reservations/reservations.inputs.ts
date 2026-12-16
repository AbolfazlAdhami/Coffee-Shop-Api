import { Field, ID, InputType, Int } from '@nestjs/graphql';
import {
  IsDate,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

@InputType()
export class CreateTableInput {
  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name!: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(50)
  capacity!: number;
}

@InputType()
export class CreateReservationInput {
  @Field(() => ID)
  @IsUUID()
  tableId!: string;

  @Field(() => Date)
  @IsDate()
  startsAt!: Date;

  @Field(() => Date)
  @IsDate()
  endsAt!: Date;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(50)
  guests!: number;
}
