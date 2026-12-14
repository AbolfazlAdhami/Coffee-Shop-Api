import { Field, InputType } from '@nestjs/graphql';
import { Role } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

@InputType()
export class CreateUserInput {
  @Field()
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @Field()
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;

  @Field(() => Role)
  @IsEnum(Role)
  role!: Role;
}
