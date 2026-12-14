import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { User } from '@prisma/client';
import { AuthenticatedGraphqlContext } from '../guards/gql-auth/gql-auth.guard';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User | undefined => {
    const gqlContext = GqlExecutionContext.create(context);
    return gqlContext.getContext<AuthenticatedGraphqlContext>().req.user;
  },
);
