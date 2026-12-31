import { Pool, PoolClient } from 'pg';

let pool: Pool | undefined;
let warned = false;

function mockPool(): Pool {
  if (!warned) {
    warned = true;
    console.warn('[AI Studio] DATABASE_URL not configured — mock DB active');
  }
  const empty = async () => ({ rows: [], rowCount: 0 });
  return {
    query: empty,
    connect: async () => ({ query: empty, release: () => {} }),
  } as unknown as Pool;
}

export function db(): Pool {
  if (!process.env.DATABASE_URL) return (pool ??= mockPool());
  try {
    return (pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));
  } catch {
    return (pool ??= mockPool());
  }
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
