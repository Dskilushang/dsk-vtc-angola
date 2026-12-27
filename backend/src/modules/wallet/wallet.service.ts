import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { withTenant } from '../../common/db';

export interface CashSettlement {
  settled: boolean; // false si la course était déjà réglée
  driverDebitAoa: number;
  tenantCutAoa: number;
  platformCutAoa: number;
}

interface WalletRow {
  id: string;
  owner_type: string;
}

@Injectable()
export class WalletService {
  constructor(@Inject('PG_POOL') private readonly db: Pool) {}

  /**
   * Règlement de la commission d'une course CASH (CCT Module 8).
   *   Débit chauffeur = -(part Proprio + part Éditeur)
   *   Crédit Proprio  = +part Proprio          (dans ce service)
   *   Crédit Éditeur  = +part Éditeur          (fonction SQL credit_platform_commission)
   * Tout se passe dans une seule transaction. Idempotent par course.
   */
  async settleCashRide(tenantId: string, rideId: string): Promise<CashSettlement> {
    return withTenant(this.db, tenantId, (c) => this.settle(c, tenantId, rideId));
  }

  private async settle(c: PoolClient, tenantId: string, rideId: string): Promise<CashSettlement> {
    // 1) Verrouille la course : deux règlements simultanés ne passent pas en même temps.
    const rideRes = await c.query(
      `SELECT id, status, payment_method, driver_id, final_fare_aoa
         FROM rides WHERE id = $1 FOR UPDATE`,
      [rideId],
    );
    if (rideRes.rowCount === 0) {
      throw new NotFoundException('Course introuvable.');
    }
    const ride = rideRes.rows[0];
    if (ride.status !== 'COMPLETED') {
      throw new ConflictException('La course doit être terminée avant le règlement.');
    }
    if (ride.payment_method !== 'CASH') {
      throw new BadRequestException('Ce règlement ne concerne que les courses payées en espèces.');
    }
    if (!ride.driver_id || ride.final_fare_aoa === null) {
      throw new BadRequestException('Course incomplète : chauffeur ou tarif final manquant.');
    }

    // 2) Idempotence : si la commission est déjà débitée, on ne refait rien.
    const done = await c.query(
      `SELECT 1 FROM wallet_ledger WHERE ride_id = $1 AND entry_type = 'DRIVER_COMMISSION_DEBIT'`,
      [rideId],
    );
    if ((done.rowCount ?? 0) > 0) {
      return { settled: false, driverDebitAoa: 0, tenantCutAoa: 0, platformCutAoa: 0 };
    }

    // 3) Taux de commission du Proprio (table tenants, sans RLS).
    const tRes = await c.query(
      'SELECT platform_fee_percent, tenant_fee_percent FROM tenants WHERE id = $1',
      [tenantId],
    );
    if (tRes.rowCount === 0) {
      throw new NotFoundException('Proprio introuvable.');
    }
    const fare = Number(ride.final_fare_aoa);
    const platformCut = Math.round((fare * Number(tRes.rows[0].platform_fee_percent)) / 100);
    const tenantCut = Math.round((fare * Number(tRes.rows[0].tenant_fee_percent)) / 100);
    const driverDebit = platformCut + tenantCut;

    // 4) Portefeuilles du chauffeur et du Proprio (visibles par RLS dans ce contexte).
    const wRes = await c.query<WalletRow>(
      `SELECT id, owner_type FROM wallet_accounts
        WHERE (owner_type = 'DRIVER' AND owner_user_id = $1) OR owner_type = 'TENANT'`,
      [ride.driver_id],
    );
    const find = (type: string): WalletRow => {
      const matches = wRes.rows.filter((w) => w.owner_type === type);
      if (matches.length !== 1) {
        throw new ConflictException(`Portefeuille « ${type} » manquant ou en double.`);
      }
      return matches[0];
    };
    const driverWallet = find('DRIVER');
    const tenantWallet = find('TENANT');

    // 5) Verrouille dans un ordre fixe (par id) : pas d'interblocage entre règlements.
    const lockIds = [driverWallet.id, tenantWallet.id].sort();
    await c.query('SELECT id FROM wallet_accounts WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE', [
      lockIds,
    ]);

    // 6) Mouvements de solde chauffeur et Proprio.
    const dRes = await c.query(
      `UPDATE wallet_accounts SET balance_aoa = balance_aoa - $1, updated_at = NOW()
        WHERE id = $2 RETURNING balance_aoa`,
      [driverDebit, driverWallet.id],
    );
    const tRes2 = await c.query(
      `UPDATE wallet_accounts SET balance_aoa = balance_aoa + $1, updated_at = NOW()
        WHERE id = $2 RETURNING balance_aoa`,
      [tenantCut, tenantWallet.id],
    );
    if (dRes.rowCount !== 1 || tRes2.rowCount !== 1) {
      throw new ConflictException('Mise à jour de portefeuille impossible.');
    }

    // 7) Crédit de l'Éditeur : fonction SQL dédiée (seule voie d'écriture sur ce portefeuille).
    //    Si elle échoue, toute la transaction est annulée.
    await c.query('SELECT credit_platform_commission($1, $2, $3) AS balance', [
      tenantId,
      rideId,
      platformCut,
    ]);

    // 8) Journal immuable pour le chauffeur et le Proprio (le trigger interdit toute modification).
    await c.query(
      `INSERT INTO wallet_ledger
         (tenant_id, wallet_id, ride_id, entry_type, amount_aoa, balance_after_aoa)
       VALUES
         ($1, $2, $3, 'DRIVER_COMMISSION_DEBIT', $4, $5),
         ($1, $6, $3, 'TENANT_COMMISSION', $7, $8)`,
      [
        tenantId,
        driverWallet.id,
        rideId,
        -driverDebit,
        dRes.rows[0].balance_aoa,
        tenantWallet.id,
        tenantCut,
        tRes2.rows[0].balance_aoa,
      ],
    );

    return { settled: true, driverDebitAoa: driverDebit, tenantCutAoa: tenantCut, platformCutAoa: platformCut };
  }
}
