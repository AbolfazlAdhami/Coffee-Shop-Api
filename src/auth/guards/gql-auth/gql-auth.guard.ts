import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { AuthService } from '../../auth.service';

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
    private readonly authService: AuthService,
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
      const payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
      if (!payload.sub) {
        throw new UnauthorizedException('Token subject is missing');
      }
      const user = await this.authService.validateAccessToken(payload.sub);
      if (!user) {
        throw new UnauthorizedException('User is unavailable');
      }
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
