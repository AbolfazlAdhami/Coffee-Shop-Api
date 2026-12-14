import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../../decorators/roles.decorator';
import { AuthenticatedGraphqlContext } from '../gql-auth/gql-auth.guard';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;

    const gqlContext = GqlExecutionContext.create(context);
    const user = gqlContext.getContext<AuthenticatedGraphqlContext>().req.user;
    return Boolean(user && roles.includes(user.role));
  }
}
