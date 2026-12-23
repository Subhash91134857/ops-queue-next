import path from 'node:path';
import type { DB } from './database';
import { migrate } from './database';
import { createPgDb } from './pg';
import { seedIfEmpty } from './repo';

const g = globalThis as unknown as { __opsDb?: Promise<DB> };

export function getDb(): Promise<DB> {
  g.__opsDb ??= (async () => {
    const db = createPgDb(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/opsqueue');
    await migrate(db);
    await seedIfEmpty(db, path.join(process.cwd(), 'data', 'seed.json'));
    return db;
  })().catch((e) => { g.__opsDb = undefined; throw e; });
  return g.__opsDb;
}
