import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { ReservationStatus } from '@prisma/client';

registerEnumType(ReservationStatus, { name: 'ReservationStatus' });

@ObjectType()
export class CafeTableObject {
  @Field(() => ID) id!: string;
  @Field() name!: string;
  @Field(() => Int) capacity!: number;
  @Field() isActive!: boolean;
}

@ObjectType()
export class ReservationObject {
  @Field(() => ID) id!: string;
  @Field() userId!: string;
  @Field() tableId!: string;
  @Field(() => Date) startsAt!: Date;
  @Field(() => Date) endsAt!: Date;
  @Field(() => Int) guests!: number;
  @Field(() => ReservationStatus) status!: ReservationStatus;
  @Field(() => CafeTableObject) table!: CafeTableObject;
  @Field() createdAt!: Date;
}
