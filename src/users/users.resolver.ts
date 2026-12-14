import { ForbiddenException, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Role } from '@prisma/client';
import type { User } from '@prisma/client';
import { UserMutationPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles/roles.guard';
import { CreateUserInput } from './dto/create-user.input/create-user.input';
import { UpdateUserInput } from './dto/update-user.input/update-user.input';
import { UserObject } from './users.types';
import { UsersService } from './users.service';

@Resolver(() => UserObject)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => UserObject)
  @UseGuards(GqlAuthGuard)
  me(@CurrentUser() user: User): UserObject {
    return this.usersService.toSafeUser(user);
  }

  @Query(() => [UserObject], { name: 'users' })
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  async users(): Promise<UserObject[]> {
    const users = await this.usersService.listUsers();
    return users.map((user) => this.usersService.toSafeUser(user));
  }

  @Mutation(() => UserObject)
  @UseGuards(GqlAuthGuard)
  async updateMyProfile(
    @CurrentUser() user: User,
    @Args('input') input: UpdateUserInput,
  ): Promise<UserObject> {
    const updatedUser = await this.usersService.updateProfile(user.id, input);
    return this.usersService.toSafeUser(updatedUser);
  }

  @Mutation(() => UserMutationPayload)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async createEmployee(
    @Args('input') input: CreateUserInput,
  ): Promise<UserMutationPayload> {
    if (input.role === Role.CUSTOMER) {
      throw new ForbiddenException(
        'Use customer registration to create customers',
      );
    }
    const user = await this.usersService.createManagedUser(input);
    return { user: this.usersService.toSafeUser(user) };
  }

  @Mutation(() => UserMutationPayload)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async setUserActive(
    @CurrentUser() actor: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('isActive') isActive: boolean,
  ): Promise<UserMutationPayload> {
    const user = await this.usersService.setActive(id, isActive, actor.id);
    return { user: this.usersService.toSafeUser(user) };
  }

  @Mutation(() => UserMutationPayload)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  async assignUserRole(
    @CurrentUser() actor: User,
    @Args('id', { type: () => ID }) id: string,
    @Args('role', { type: () => Role }) role: Role,
  ): Promise<UserMutationPayload> {
    const user = await this.usersService.assignRole(id, role, actor);
    return { user: this.usersService.toSafeUser(user) };
  }
}
