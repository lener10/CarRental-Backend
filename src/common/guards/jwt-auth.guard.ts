import { ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';

type AuthenticatedRequest = Request & {
  user?: { mustChangePassword?: boolean };
};

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const requestPath = `${request.baseUrl}${request.path}`.replace(/\/+$/, '');
    const isPasswordSetupRoute =
      (request.method === 'PATCH' && /\/auth\/password$/.test(requestPath)) ||
      (request.method === 'GET' && /\/auth\/me$/.test(requestPath));

    if (request.user?.mustChangePassword && !isPasswordSetupRoute) {
      throw new ForbiddenException(
        'Vous devez modifier votre mot de passe temporaire avant de continuer.',
      );
    }
    return true;
  }
}
