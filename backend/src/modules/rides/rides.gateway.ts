import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Pool } from 'pg';
import { Server, Socket } from 'socket.io';
import { DispatchService } from '../dispatch/dispatch.service';
import { withTenant } from '../../common/db';
import { AccessTokenPayload } from '../auth/jwt-auth.guard';

interface SocketIdentity {
  tenantId: string;
  userId: string;
  role: AccessTokenPayload['role'];
}

const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

@WebSocketGateway({
  cors: { origin: allowedOrigins.length > 0 ? allowedOrigins : false },
  namespace: '/realtime',
})
@Injectable()
export class RidesGateway implements OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly dispatchService: DispatchService,
    private readonly jwt: JwtService,
    @Inject('PG_POOL') private readonly db: Pool,
  ) {}

  afterInit(server: Server): void {
    server.use(async (client, next) => {
      try {
        const authToken = client.handshake.auth?.accessToken;
        const header = client.handshake.headers.authorization;
        const token =
          typeof authToken === 'string'
            ? authToken
            : typeof header === 'string' && header.startsWith('Bearer ')
              ? header.slice(7)
              : '';

        if (!token) return next(new Error('Authentification requise.'));

        const identity = this.jwt.verify<AccessTokenPayload>(token, {
          algorithms: ['HS256'],
        });
        if (
          !identity.sub ||
          !identity.tenantId ||
          !['DRIVER', 'PASSENGER', 'DISPATCHER', 'TENANT_ADMIN'].includes(identity.role)
        ) {
          return next(new Error('Identité invalide.'));
        }

        const active = await withTenant(this.db, identity.tenantId, async (clientDb) => {
          const result = await clientDb.query(
            `SELECT u.id
               FROM users u
               JOIN tenants t ON t.id = u.tenant_id
              WHERE u.id = $1
                AND u.tenant_id = $2
                AND u.role = $3
                AND u.is_active = TRUE
                AND t.status IN ('ACTIVE', 'TRIAL')`,
            [identity.sub, identity.tenantId, identity.role],
          );
          return result.rowCount === 1;
        });

        if (!active) return next(new Error('Compte ou opérateur inactif.'));
        client.data.identity = {
          tenantId: identity.tenantId,
          userId: identity.sub,
          role: identity.role,
        } satisfies SocketIdentity;
        next();
      } catch {
        next(new Error('Session invalide ou expirée.'));
      }
    });
  }

  private requireDriver(client: Socket): SocketIdentity {
    const identity = client.data.identity as SocketIdentity | undefined;
    if (!identity || identity.role !== 'DRIVER') {
      throw new Error('Action réservée aux chauffeurs authentifiés.');
    }
    return identity;
  }

  private async assertDriverEligible(
    identity: SocketIdentity,
    categoryCode: string,
    requireOnline = true,
  ): Promise<void> {
    const eligible = await withTenant(this.db, identity.tenantId, async (clientDb) => {
      const result = await clientDb.query(
        `SELECT 1
           FROM driver_profiles dp
           JOIN vehicles v ON v.driver_id = dp.user_id
           JOIN vehicle_categories vc ON vc.id = v.category_id
          WHERE dp.user_id = $1
            AND dp.tenant_id = $2
            AND dp.kyc_status = 'APPROVED'
            AND ($4::boolean = FALSE OR dp.is_online = TRUE)
            AND vc.code = $3
          LIMIT 1`,
        [identity.userId, identity.tenantId, categoryCode, requireOnline],
      );
      return result.rowCount === 1;
    });
    if (!eligible) throw new Error('Chauffeur non autorisé ou véhicule non conforme.');
  }

  @SubscribeMessage('driver:online')
  async handleDriverOnline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { categoryCode: string },
  ) {
    const identity = this.requireDriver(client);
    if (!payload || typeof payload.categoryCode !== 'string') {
      throw new Error('Catégorie de véhicule invalide.');
    }
    await this.assertDriverEligible(identity, payload.categoryCode, false);
    await withTenant(this.db, identity.tenantId, (clientDb) =>
      clientDb.query(
        `UPDATE driver_profiles SET is_online = TRUE
          WHERE user_id = $1 AND tenant_id = $2 AND kyc_status = 'APPROVED'`,
        [identity.userId, identity.tenantId],
      ),
    );
    await client.join(`tenant:${identity.tenantId}:driver:${identity.userId}`);
    return { status: 'ONLINE' };
  }

  @SubscribeMessage('driver:location')
  async handleDriverLocation(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { categoryCode: string; lat: number; lng: number; activeRideId?: string },
  ) {
    const identity = this.requireDriver(client);
    if (
      !payload ||
      typeof payload.categoryCode !== 'string' ||
      !Number.isFinite(payload.lat) ||
      !Number.isFinite(payload.lng) ||
      payload.lat < -90 ||
      payload.lat > 90 ||
      payload.lng < -180 ||
      payload.lng > 180
    ) {
      throw new Error('Coordonnées ou catégorie invalides.');
    }
    await this.assertDriverEligible(identity, payload.categoryCode);
    await this.dispatchService.updateDriverLocation(
      identity.tenantId,
      payload.categoryCode,
      identity.userId,
      payload.lat,
      payload.lng,
    );
    if (payload.activeRideId) {
      const ownsRide = await withTenant(this.db, identity.tenantId, async (clientDb) => {
        const result = await clientDb.query(
          `SELECT 1 FROM rides
            WHERE id = $1 AND tenant_id = $2 AND driver_id = $3
              AND status = 'IN_PROGRESS'
            LIMIT 1`,
          [payload.activeRideId, identity.tenantId, identity.userId],
        );
        return result.rowCount === 1;
      });
      if (ownsRide) {
        this.server.to(`ride:${payload.activeRideId}`).emit('ride:driver_moved', {
          driverId: identity.userId,
          lat: payload.lat,
          lng: payload.lng,
          ts: Date.now(),
        });
      }
    }
    return { status: 'LOCATION_UPDATED' };
  }

  @SubscribeMessage('ride:submit_bid')
  async handleDriverBid(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { rideId: string; bidAmountAoa: number; etaMinutes: number },
  ) {
    const identity = this.requireDriver(client);
    if (
      !payload ||
      typeof payload.rideId !== 'string' ||
      !Number.isFinite(payload.bidAmountAoa) ||
      payload.bidAmountAoa <= 0 ||
      !Number.isInteger(payload.etaMinutes) ||
      payload.etaMinutes <= 0
    ) {
      throw new Error('Proposition invalide.');
    }

    const allowed = await withTenant(this.db, identity.tenantId, async (clientDb) => {
      const result = await clientDb.query(
        `SELECT 1
           FROM rides r
          WHERE r.id = $1
            AND r.tenant_id = $2
            AND r.status IN ('REQUESTED', 'BIDDING')
            AND EXISTS (
              SELECT 1
                FROM driver_profiles dp
                JOIN vehicles v ON v.driver_id = dp.user_id
               WHERE dp.user_id = $3
                 AND dp.tenant_id = $2
                 AND dp.kyc_status = 'APPROVED'
                 AND dp.is_online = TRUE
                 AND v.category_id = r.category_id
            )
          LIMIT 1`,
        [payload.rideId, identity.tenantId, identity.userId],
      );
      return result.rowCount === 1;
    });

    if (!allowed) throw new Error('Course indisponible ou chauffeur non autorisé.');
    this.server.to(`ride:${payload.rideId}`).emit('ride:new_bid', {
      rideId: payload.rideId,
      driverId: identity.userId,
      bidAmountAoa: payload.bidAmountAoa,
      etaMinutes: payload.etaMinutes,
    });
    return { delivered: true };
  }
}
