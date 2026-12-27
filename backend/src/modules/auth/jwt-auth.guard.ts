import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export interface AccessTokenPayload {
  sub: string; // user_id
  tenantId: string;
  role: 'PASSENGER' | 'DRIVER' | 'DISPATCHER' | 'TENANT_ADMIN' | 'SUPER_ADMIN';
}

/**
 * Vérifie le jeton d'accès Bearer. Le tenant_id vient du JWT, jamais du header client
 * (CCT §2.1 : le tenant_id du JWT fait toujours foi).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header = req.headers['authorization'] as string | undefined;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentification requise.');
    }
    try {
      const payload = this.jwt.verify<AccessTokenPayload>(header.slice(7), {
        algorithms: ['HS256'],
      });
      req.user = payload;
      req.tenantId = payload.tenantId;
      return true;
    } catch {
      throw new UnauthorizedException('Session invalide ou expirée.');
    }
  }
}
