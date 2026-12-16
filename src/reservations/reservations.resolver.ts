import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ReservationStatus, Role, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles/roles.guard';
import {
  CreateTableInput,
  CreateReservationInput,
} from './reservations.inputs';
import { CafeTableObject, ReservationObject } from './reservations.types';
import { ReservationsService } from './reservations.service';

@Resolver()
export class ReservationsResolver {
  constructor(private readonly reservations: ReservationsService) {}

  @Query(() => [CafeTableObject])
  cafeTables() {
    return this.reservations.listTables();
  }

  @Query(() => [ReservationObject])
  @UseGuards(GqlAuthGuard)
  reservationsList(@CurrentUser() user: User) {
    return this.reservations.listReservations(user);
  }

  @Mutation(() => CafeTableObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  createCafeTable(@Args('input') input: CreateTableInput) {
    return this.reservations.createTable(input.name, input.capacity);
  }

  @Mutation(() => ReservationObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  createReservation(
    @CurrentUser() user: User,
    @Args('input') input: CreateReservationInput,
  ) {
    return this.reservations.createReservation(
      user,
      input.tableId,
      input.startsAt,
      input.endsAt,
      input.guests,
    );
  }

  @Mutation(() => ReservationObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER, Role.EMPLOYEE, Role.MANAGER, Role.ADMIN)
  updateReservationStatus(
    @CurrentUser() user: User,
    @Args('reservationId', { type: () => ID }) reservationId: string,
    @Args('status', { type: () => ReservationStatus })
    status: ReservationStatus,
  ) {
    return this.reservations.updateStatus(user, reservationId, status);
  }
}
