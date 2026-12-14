import { Query, Resolver } from '@nestjs/graphql';
import { UserObject } from './users.types';
import { UsersService } from './users.service';

@Resolver(() => UserObject)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => [UserObject], { name: 'users' })
  users(): UserObject[] {
    // User administration operations will be added in Phase 04.
    return [];
  }
}
