import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { migrate } from '../src/lib/database';
import { createRequest, listRequests, runAssignment, seedIfEmpty } from '../src/lib/repo';
import { wrapPglite } from './helpers';

it('data and assignments survive closing and reopening the database (restart)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'opsq-'));
  try {
    let db = wrapPglite(new PGlite(dir));
    await migrate(db); await seedIfEmpty(db, 'data/seed.json');
    await runAssignment(db, '2026-11-11T00:00:00.000Z');
    const before = await listRequests(db);
    await db.close();

    db = wrapPglite(new PGlite(dir)); // "restart"
    await migrate(db); await seedIfEmpty(db, 'data/seed.json'); // must not re-seed or overwrite
    expect(await listRequests(db)).toEqual(before);
    expect(before.filter((r) => r.assignedTo)).toHaveLength(6);

    expect((await runAssignment(db, '2027-01-01T00:00:00.000Z')).assignedCount).toBe(0);
    expect(await listRequests(db)).toEqual(before);
    expect((await createRequest(db, { title: 'After restart', priority: 1, skill: 'api', effortPoints: 1 }, '2027-01-01T00:00:00.000Z')).id).toBe('R110');
    await db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
