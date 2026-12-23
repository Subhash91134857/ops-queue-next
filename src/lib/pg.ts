import pg from 'pg';
import type { DB, Queryable } from './database';

export function createPgDb(connectionString: string): DB {
  const pool = new pg.Pool({ connectionString });
  const wrap = (c: pg.Pool | pg.PoolClient): Queryable => ({
    query: async (text, params) => { const r = await c.query(text, params as any[]); return { rows: r.rows, rowCount: r.rowCount ?? 0 }; },
  });
  return {
    ...wrap(pool),
    async tx(fn) {
      const client = await pool.connect();
      try { await client.query('BEGIN'); const out = await fn(wrap(client)); await client.query('COMMIT'); return out; }
      catch (e) { await client.query('ROLLBACK'); throw e; }
      finally { client.release(); }
    },
    close: () => pool.end(),
  };
}
