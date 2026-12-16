import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Role, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles/roles.guard';
import { CreateOrderInput } from './dto/create-order.input';
import { UpdateOrderStatusInput } from './dto/update-order-status.input';
import { OrderObject } from './orders.types';
import { OrdersService } from './orders.service';

@Resolver(() => OrderObject)
@UseGuards(GqlAuthGuard)
export class OrdersResolver {
  constructor(private readonly orders: OrdersService) {}

  @Query(() => [OrderObject])
  orderHistory(@CurrentUser() user: User) {
    return this.orders.listHistory(user);
  }

  @Query(() => [OrderObject])
  orderHistoryPage(
    @CurrentUser() user: User,
    @Args('afterId', { nullable: true }) afterId?: string,
    @Args('take', { type: () => Number, nullable: true, defaultValue: 50 })
    take = 50,
  ) {
    return this.orders.listHistoryPage(user, afterId, take);
  }

  @Query(() => OrderObject)
  order(@CurrentUser() user: User, @Args('orderId') orderId: string) {
    return this.orders.getOrder(user, orderId);
  }

  @Mutation(() => OrderObject)
  @UseGuards(RolesGuard)
  @Roles(Role.CUSTOMER)
  createOrder(
    @CurrentUser() user: User,
    @Args('input') input: CreateOrderInput,
  ) {
    return this.orders.createOrder(user, input);
  }

  @Mutation(() => OrderObject)
  @UseGuards(RolesGuard)
  @Roles(Role.EMPLOYEE, Role.MANAGER, Role.ADMIN)
  updateOrderStatus(
    @CurrentUser() user: User,
    @Args('input') input: UpdateOrderStatusInput,
  ) {
    return this.orders.updateStatus(user, input);
  }
}
