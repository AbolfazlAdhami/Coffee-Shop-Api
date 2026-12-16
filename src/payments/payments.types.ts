import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { PaymentMethod, PaymentStatus } from '@prisma/client';

registerEnumType(PaymentMethod, { name: 'PaymentMethod' });
registerEnumType(PaymentStatus, { name: 'PaymentStatus' });

@ObjectType()
export class RefundObject {
  @Field(() => ID) id!: string;
  @Field() paymentId!: string;
  @Field() amount!: string;
  @Field() reason!: string;
  @Field() createdAt!: Date;
}

@ObjectType()
export class PaymentObject {
  @Field(() => ID) id!: string;
  @Field() orderId!: string;
  @Field(() => PaymentMethod) method!: PaymentMethod;
  @Field(() => PaymentStatus) status!: PaymentStatus;
  @Field() amount!: string;
  @Field() createdAt!: Date;
  @Field(() => [RefundObject]) refunds!: RefundObject[];
}

@ObjectType()
export class RefundResultObject {
  @Field(() => PaymentObject) payment!: PaymentObject;
  @Field(() => RefundObject) refund!: RefundObject;
}
