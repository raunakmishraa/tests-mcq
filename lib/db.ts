import { Pool, PoolClient } from 'pg';

let pool: Pool | undefined;

export function db(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw Error('DATABASE_URL is required for database operations');
  // Session/transaction pooler endpoint with a conservative per-instance cap.
  if (!pool) {
    pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 15000 });
    pool.on('error', () => console.warn('Idle database connection interrupted'));
  }
  return pool;
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>) {
  const c = await db().connect();
  try {
    await c.query('BEGIN');
    const v = await fn(c);
    await c.query('COMMIT');
    return v;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
