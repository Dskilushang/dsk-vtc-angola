import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Pool } from 'pg';
import { createHash, randomBytes } from 'crypto';
import { withTenant } from '../../common/db';
import { OtpService } from './otp.service';
import { OtpRequestDto, OtpVerifyDto } from './dto';

const ACCESS_TTL_SEC = 15 * 60; // CCT Module 1 : access token 15 min
const REFRESH_TTL_DAYS = 30; // refresh token 30 jours, stocké haché
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    @Inject('PG_POOL') private readonly db: Pool,
    private readonly otp: OtpService,
    private readonly jwt: JwtService,
  ) {}

  private async assertTenantOpen(tenantId: string): Promise<void> {
    // La table tenants n'a pas de RLS : on lit son statut directement.
    const r = await this.db.query('SELECT status FROM tenants WHERE id = $1', [tenantId]);
    if (r.rowCount === 0) {
      throw new NotFoundException('Proprio introuvable.');
    }
    const status = r.rows[0].status as string;
    if (status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'TENANT_SUSPENDED',
        message: 'Ce service est temporairement suspendu.',
      });
    }
    if (status !== 'ACTIVE' && status !== 'TRIAL') {
      // Tenant technique (PLATFORM) : aucune connexion d'utilisateur.
      throw new ForbiddenException('Proprio non accessible.');
    }
  }

  async requestOtp(dto: OtpRequestDto): Promise<{ sent: true }> {
    await this.assertTenantOpen(dto.tenantId);
    await this.otp.send(dto.tenantId, dto.phone);
    return { sent: true };
  }

  async verifyOtp(dto: OtpVerifyDto) {
    await this.assertTenantOpen(dto.tenantId);
    await this.otp.verify(dto.tenantId, dto.phone, dto.code);

    const user = await withTenant(this.db, dto.tenantId, async (c) => {
      const r = await c.query(
        `INSERT INTO users (tenant_id, role, phone, full_name)
         VALUES ($1, $2, $3, '')
         ON CONFLICT (tenant_id, phone, role) DO UPDATE SET phone = EXCLUDED.phone
         RETURNING id, role, is_active`,
        [dto.tenantId, dto.role, dto.phone],
      );
      return r.rows[0];
    });

    if (!user.is_active) {
      throw new ForbiddenException('Compte désactivé. Contactez votre Proprio.');
    }
    return this.issueTokens(user.id, dto.tenantId, user.role);
  }

  /**
   * Format du refresh token : `{tenantId}.{aléatoire}`. Le tenant est dans le jeton
   * pour pouvoir activer le contexte RLS avant la recherche.
   * Rotation : l'ancien jeton est révoqué à chaque usage.
   */
  async refresh(refreshToken: string) {
    const dot = refreshToken.indexOf('.');
    const tenantId = dot > 0 ? refreshToken.slice(0, dot) : '';
    if (!UUID_RE.test(tenantId)) {
      throw new UnauthorizedException('Session invalide.');
    }

    const session = await withTenant(this.db, tenantId, async (c) => {
      const revoked = await c.query(
        `UPDATE refresh_tokens SET revoked_at = NOW()
          WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()
          RETURNING user_id`,
        [sha256(refreshToken)],
      );
      if (revoked.rowCount === 0) {
        throw new UnauthorizedException('Session invalide ou expirée.');
      }
      const u = await c.query('SELECT id, role, is_active FROM users WHERE id = $1', [
        revoked.rows[0].user_id,
      ]);
      if (u.rowCount === 0 || !u.rows[0].is_active) {
        throw new UnauthorizedException('Compte inactif.');
      }
      return { id: u.rows[0].id as string, role: u.rows[0].role as string };
    });

    return this.issueTokens(session.id, tenantId, session.role);
  }

  private async issueTokens(userId: string, tenantId: string, role: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, tenantId, role },
      { algorithm: 'HS256', expiresIn: ACCESS_TTL_SEC },
    );

    const refreshToken = `${tenantId}.${randomBytes(32).toString('base64url')}`;
    await withTenant(this.db, tenantId, (c) =>
      c.query(
        `INSERT INTO refresh_tokens (tenant_id, user_id, token_hash, expires_at)
         VALUES ($1, $2, $3, NOW() + make_interval(days => $4))`,
        [tenantId, userId, sha256(refreshToken), REFRESH_TTL_DAYS],
      ),
    );

    return { accessToken, refreshToken, expiresIn: ACCESS_TTL_SEC };
  }
}
