import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PaymentMethod, PaymentStatus, Role, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles/roles.guard';
import { PaymentObject, RefundResultObject } from './payments.types';
import { PaymentsService } from './payments.service';

@Resolver(() => PaymentObject)
@UseGuards(GqlAuthGuard)
export class PaymentsResolver {
  constructor(private readonly payments: PaymentsService) {}

  @Query(() => [PaymentObject])
  paymentsList(@CurrentUser() user: User) {
    return this.payments.list(user);
  }

  @Mutation(() => PaymentObject)
  @UseGuards(RolesGuard)
  recordPayment(
    @CurrentUser() user: User,
    @Args('orderId') orderId: string,
    @Args('method', { type: () => PaymentMethod }) method: PaymentMethod,
  ) {
    return this.payments.recordPayment(user, orderId, method);
  }

  @Mutation(() => PaymentObject)
  @UseGuards(RolesGuard)
  @Roles(Role.EMPLOYEE, Role.MANAGER, Role.ADMIN)
  updatePaymentStatus(
    @CurrentUser() user: User,
    @Args('paymentId') paymentId: string,
    @Args('status', { type: () => PaymentStatus }) status: PaymentStatus,
  ) {
    return this.payments.updateStatus(user, paymentId, status);
  }

  @Mutation(() => RefundResultObject)
  @UseGuards(RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  issueRefund(
    @CurrentUser() user: User,
    @Args('paymentId') paymentId: string,
    @Args('amount') amount: string,
    @Args('reason') reason: string,
  ) {
    return this.payments.refund(user, paymentId, amount, reason);
  }
}
