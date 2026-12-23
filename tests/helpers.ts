import { PGlite } from '@electric-sql/pglite';
import { migrate, type DB, type Queryable } from '../src/lib/database';

const wrap = (c: any): Queryable => ({
  query: async (text, params) => { const r = await c.query(text, params); return { rows: r.rows, rowCount: r.affectedRows ?? 0 }; },
});
export const wrapPglite = (pg: PGlite): DB => ({ ...wrap(pg), tx: (fn) => pg.transaction((tx) => fn(wrap(tx))), close: () => pg.close() });

let shared: Promise<DB> | undefined;
export async function testDb(): Promise<DB> {
  shared ??= (async () => { const db = wrapPglite(new PGlite()); await migrate(db); return db; })();
  const db = await shared;
  await db.query('TRUNCATE requests, agents CASCADE');
  await db.query('ALTER SEQUENCE request_seq RESTART WITH 110');
  return db;
}
