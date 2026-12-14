import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface AuthenticatedGraphqlContext {
  req: {
    headers: Record<string, string | string[] | undefined>;
    user?: User;
  };
}

@Injectable()
export class GqlAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const gqlContext = GqlExecutionContext.create(context);
    const request = gqlContext.getContext<AuthenticatedGraphqlContext>().req;
    const authorization = request.headers.authorization;
    const token = Array.isArray(authorization)
      ? undefined
      : authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

    if (!token) {
      throw new UnauthorizedException('A bearer access token is required');
    }

    try {
      const payload = this.verifyToken(token);
      if (!payload.sub) {
        throw new UnauthorizedException('Token subject is missing');
      }
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });
      if (!user?.isActive) {
        throw new UnauthorizedException('User is unavailable');
      }
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  private verifyToken(token: string): { sub: string } {
    // JWT verification is delegated to the injected verifier service.
    return this.jwtService.verify(token);
  }
}
