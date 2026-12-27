import { Pool, PoolClient } from 'pg';

/**
 * Exécute `fn` dans une transaction dont le contexte Proprio est fixé.
 * Les politiques RLS PostgreSQL lisent `app.current_tenant_id` : sans cet appel,
 * aucune ligne métier n'est visible (fail-closed).
 */
export async function withTenant<T>(
  pool: Pool,
  tenantId: string,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantId]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
