import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { withTenant } from '../../common/db';
import { computeFare, FareQuote } from './fare';

@Injectable()
export class PricingService {
  constructor(@Inject('PG_POOL') private readonly db: Pool) {}

  /**
   * Devis pour une catégorie du Proprio. Les tarifs viennent de la base du Proprio,
   * jamais du client.
   */
  async quote(
    tenantId: string,
    categoryCode: string,
    distanceKm: number,
    durationMin: number,
    surgeMultiplier = 1,
  ): Promise<FareQuote & { categoryCode: string }> {
    const r = await withTenant(this.db, tenantId, (c) =>
      c.query(
        `SELECT base_fare_aoa, per_km_aoa, per_min_aoa, min_fare_aoa, max_discount_percent
           FROM vehicle_categories WHERE code = $1`,
        [categoryCode],
      ),
    );
    if (r.rowCount === 0) {
      throw new NotFoundException('Catégorie de véhicule inconnue pour ce Proprio.');
    }
    const row = r.rows[0];
    const quote = computeFare({
      baseFareAoa: Number(row.base_fare_aoa),
      perKmAoa: Number(row.per_km_aoa),
      perMinAoa: Number(row.per_min_aoa),
      minFareAoa: Number(row.min_fare_aoa),
      maxDiscountPercent: Number(row.max_discount_percent),
      distanceKm,
      durationMin,
      surgeMultiplier,
    });
    return { ...quote, categoryCode };
  }
}
