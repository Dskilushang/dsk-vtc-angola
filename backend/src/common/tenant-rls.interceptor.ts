import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  UnauthorizedException,
} from '@nestjs/common';
import { Observable } from 'rxjs';

/**
 * Attache le tenant_id de la session au contexte de la requête.
 * Le tenant vient UNIQUEMENT du JWT vérifié (req.user, posé par JwtAuthGuard).
 * Le header X-Tenant-Id n'est jamais accepté (CCT §2.1).
 * À appliquer sur les routes protégées : @UseGuards(JwtAuthGuard) puis @UseInterceptors(TenantRlsInterceptor).
 */
@Injectable()
export class TenantRlsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const tenantId: string | undefined = req.user?.tenantId;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!tenantId || !uuidRegex.test(tenantId)) {
      throw new UnauthorizedException('Tenant (Proprio) invalide ou manquant.');
    }

    req.tenantId = tenantId;
    return next.handle();
  }
}
