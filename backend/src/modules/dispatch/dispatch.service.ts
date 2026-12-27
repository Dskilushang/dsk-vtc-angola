import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';

const CANDIDATES = 50; // chauffeurs lus dans le GEO avant filtrage
const MAX_RESULTS = 15; // chauffeurs réellement renvoyés (actifs uniquement)

/**
 * Géolocalisation et recherche des chauffeurs proches (CCT Module 4).
 * Le tarif et le règlement sont dans les modules pricing et wallet.
 */
@Injectable()
export class DispatchService {
  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  private geoKey(tenantId: string, categoryCode: string): string {
    return `geo:${tenantId}:${categoryCode}`;
  }

  private heartbeatKey(tenantId: string, driverId: string): string {
    return `driver:heartbeat:${tenantId}:${driverId}`;
  }

  async updateDriverLocation(
    tenantId: string,
    categoryCode: string,
    driverId: string,
    lat: number,
    lng: number,
  ): Promise<void> {
    await this.redis.geoadd(this.geoKey(tenantId, categoryCode), lng, lat, driverId);
    await this.redis.set(this.heartbeatKey(tenantId, driverId), '1', 'EX', 45);
  }

  /**
   * Chauffeurs proches ET actifs. Le filtre « actif » est fait avant la limite de résultats,
   * pour que des chauffeurs hors ligne ne masquent pas les disponibles.
   * Les entrées périmées sont retirées de l'index GEO au passage.
   */
  async findNearbyAvailableDrivers(
    tenantId: string,
    categoryCode: string,
    lat: number,
    lng: number,
    radiusMeters = 3000,
  ): Promise<Array<{ driverId: string; distanceKm: number }>> {
    const key = this.geoKey(tenantId, categoryCode);
    const raw = (await this.redis.call(
      'GEOSEARCH',
      key,
      'FROMLONLAT',
      lng,
      lat,
      'BYRADIUS',
      radiusMeters,
      'm',
      'ASC',
      'COUNT',
      CANDIDATES,
      'WITHDIST',
    )) as Array<[string, string]>;

    if (raw.length === 0) {
      return [];
    }

    // Une seule lecture Redis pour tous les heartbeats (au lieu d'un GET par chauffeur).
    const heartbeats = await this.redis.mget(
      raw.map(([driverId]) => this.heartbeatKey(tenantId, driverId)),
    );

    const active: Array<{ driverId: string; distanceKm: number }> = [];
    const stale: string[] = [];
    raw.forEach(([driverId, distMeters], i) => {
      if (heartbeats[i]) {
        if (active.length < MAX_RESULTS) {
          active.push({
            driverId,
            distanceKm: Number((parseFloat(distMeters) / 1000).toFixed(2)),
          });
        }
      } else {
        stale.push(driverId);
      }
    });

    if (stale.length > 0) {
      await this.redis.zrem(key, ...stale);
    }
    return active;
  }
}
