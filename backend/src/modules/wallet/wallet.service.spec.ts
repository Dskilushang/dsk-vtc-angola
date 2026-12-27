import { BadRequestException } from '@nestjs/common';
import { WalletService } from './wallet.service';

type Result = { rows: any[]; rowCount: number };
type Handler = [RegExp, (params: any[] | undefined) => Result];

// Faux client PostgreSQL : répond selon le SQL. Les requêtes non prévues renvoient vide.
function fakeDb(handlers: Handler[]) {
  const queries: Array<{ sql: string; params?: any[] }> = [];
  const client = {
    query: jest.fn(async (sql: string, params?: any[]) => {
      queries.push({ sql, params });
      for (const [re, fn] of handlers) {
        if (re.test(sql)) return fn(params);
      }
      return { rows: [], rowCount: 0 };
    }),
    release: jest.fn(),
  };
  const pool = { connect: jest.fn(async () => client) } as any;
  return { pool, client, queries };
}

const TENANT = '11111111-1111-4111-8111-111111111111';

const ride = (overrides: Record<string, unknown> = {}) => ({
  id: 'r1',
  status: 'COMPLETED',
  payment_method: 'CASH',
  driver_id: 'drv1',
  final_fare_aoa: '3300',
  ...overrides,
});

// Portefeuilles renvoyés dans un ordre volontairement non trié.
const wallets = [
  { id: 'w-tenant', owner_type: 'TENANT' },
  { id: 'w-driver', owner_type: 'DRIVER' },
];

const baseHandlers = (rideRow: any, ledgerExists = false, platformFails = false): Handler[] => [
  [/FROM rides\s+WHERE id/, () => ({ rows: [rideRow], rowCount: 1 })],
  [/FROM wallet_ledger WHERE ride_id/, () => ({ rows: ledgerExists ? [{}] : [], rowCount: ledgerExists ? 1 : 0 })],
  [/FROM tenants/, () => ({ rows: [{ platform_fee_percent: '5', tenant_fee_percent: '10' }], rowCount: 1 })],
  [/FROM wallet_accounts\s+WHERE \(owner_type/, () => ({ rows: wallets, rowCount: 2 })],
  [/ANY\(\$1::uuid\[\]\)/, () => ({ rows: [], rowCount: 2 })],
  [/UPDATE wallet_accounts SET balance_aoa = balance_aoa -/, () => ({ rows: [{ balance_aoa: '8450' }], rowCount: 1 })],
  [/UPDATE wallet_accounts SET balance_aoa = balance_aoa \+/, () => ({ rows: [{ balance_aoa: '1000' }], rowCount: 1 })],
  [/credit_platform_commission/, () => {
    if (platformFails) throw new Error('Portefeuille plateforme absent ou en double');
    return { rows: [{ balance: '5000' }], rowCount: 1 };
  }],
  [/INSERT INTO wallet_ledger/, () => ({ rows: [], rowCount: 2 })],
];

describe('WalletService.settleCashRide (CCT Module 8)', () => {
  it('débite le chauffeur et crédite Proprio et plateforme', async () => {
    const { pool, queries } = fakeDb(baseHandlers(ride()));
    const result = await new WalletService(pool).settleCashRide(TENANT, 'r1');

    // 3 300 Kz : Proprio 10 % = 330, plateforme 5 % = 165, débit chauffeur = 495
    expect(result).toEqual({ settled: true, driverDebitAoa: 495, tenantCutAoa: 330, platformCutAoa: 165 });

    const fn = queries.find((q) => /credit_platform_commission/.test(q.sql))!;
    expect(fn.params).toEqual([TENANT, 'r1', 165]);

    const ledger = queries.find((q) => /INSERT INTO wallet_ledger/.test(q.sql))!;
    expect(ledger.params).toEqual(expect.arrayContaining([-495, 330]));
  });

  it('verrouille les portefeuilles chauffeur et Proprio dans un ordre fixe (par id)', async () => {
    const { pool, queries } = fakeDb(baseHandlers(ride()));
    await new WalletService(pool).settleCashRide(TENANT, 'r1');

    const lock = queries.find((q) => /ANY\(\$1::uuid\[\]\)/.test(q.sql))!;
    expect(lock.params![0]).toEqual(['w-driver', 'w-tenant']);
  });

  it('ne touche pas directement au portefeuille de la plateforme', async () => {
    const { pool, queries } = fakeDb(baseHandlers(ride()));
    await new WalletService(pool).settleCashRide(TENANT, 'r1');
    expect(queries.some((q) => /owner_type = 'PLATFORM'/.test(q.sql))).toBe(false);
  });

  it('ne débite pas deux fois une course déjà réglée', async () => {
    const { pool, queries } = fakeDb(baseHandlers(ride(), true));
    const result = await new WalletService(pool).settleCashRide(TENANT, 'r1');

    expect(result.settled).toBe(false);
    expect(queries.some((q) => /UPDATE wallet_accounts/.test(q.sql))).toBe(false);
  });

  it('refuse une course non payée en espèces', async () => {
    const { pool } = fakeDb(baseHandlers(ride({ payment_method: 'MULTICAIXA_EXPRESS' })));
    await expect(new WalletService(pool).settleCashRide(TENANT, 'r1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuse une course non terminée', async () => {
    const { pool } = fakeDb(baseHandlers(ride({ status: 'IN_PROGRESS' })));
    await expect(new WalletService(pool).settleCashRide(TENANT, 'r1')).rejects.toThrow(
      'doit être terminée',
    );
  });

  it("annule tout si le crédit de la plateforme échoue", async () => {
    const { pool, queries } = fakeDb(baseHandlers(ride(), false, true));
    await expect(new WalletService(pool).settleCashRide(TENANT, 'r1')).rejects.toThrow('plateforme');
    expect(queries.some((q) => q.sql === 'ROLLBACK')).toBe(true);
    expect(queries.some((q) => q.sql === 'COMMIT')).toBe(false);
  });
});
