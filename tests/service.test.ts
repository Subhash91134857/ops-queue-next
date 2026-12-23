import { beforeEach, describe, expect, it } from 'vitest';
import { agentsWithUsage, createRequest, listRequests, runAssignment, seedIfEmpty } from '../src/lib/repo';
import { testDb } from './helpers';
import type { DB } from '../src/lib/database';

let db: DB;
const NOW = '2026-11-11T00:00:00.000Z';
beforeEach(async () => { db = await testDb(); await seedIfEmpty(db, 'data/seed.json'); });

describe('seed + persistence', () => {
  it('loads seed data once; every request starts unassigned', async () => {
    expect((await listRequests(db)).length).toBe(9);
    await seedIfEmpty(db, 'data/seed.json');
    expect((await listRequests(db)).length).toBe(9);
    expect((await listRequests(db)).every((r) => r.assignedTo === null)).toBe(true);
  });

  it('generates a unique ID and createdAt on the server', async () => {
    const a = await createRequest(db, { title: 'New one', priority: 1, skill: 'ui', effortPoints: 1 }, NOW);
    const b = await createRequest(db, { title: 'Another', priority: 1, skill: 'ui', effortPoints: 1 }, NOW);
    expect(a.id).toBe('R110'); expect(b.id).toBe('R111'); expect(a.createdAt).toBe(NOW);
  });
});

describe('assignment run on the supplied seed', () => {
  it('produces the expected assignments and reasons', async () => {
    const s = await runAssignment(db, NOW);
    const all = await listRequests(db);
    const owner = Object.fromEntries(all.map((r) => [r.id, r.assignedTo]));
    expect(owner).toMatchObject({ R101: 'A2', R103: 'A3', R102: 'A1', R107: 'A1', R104: 'A2', R109: 'A2', R105: null, R106: null, R108: null });
    expect(s.assignedCount).toBe(6);
    expect(s.unassignedIds.sort()).toEqual(['R105', 'R106', 'R108']);
    const reason = Object.fromEntries(all.map((r) => [r.id, r.unassignedReason]));
    expect(reason).toMatchObject({ R105: 'no_matching_skill', R106: 'no_capacity', R108: 'no_capacity' });
  });

  it('never exceeds any agent capacity', async () => {
    await runAssignment(db, NOW);
    for (const a of await agentsWithUsage(db)) expect(a.remainingPoints).toBeGreaterThanOrEqual(0);
  });

  it('a second run with no changes leaves identical state', async () => {
    await runAssignment(db, NOW);
    const before = await listRequests(db);
    const second = await runAssignment(db, '2027-01-01T00:00:00.000Z');
    expect(second.assignedCount).toBe(0);
    expect(await listRequests(db)).toEqual(before);
  });

  it('new requests never disturb existing assignments', async () => {
    await runAssignment(db, NOW);
    const before = (await listRequests(db)).filter((r) => r.assignedTo);
    await createRequest(db, { title: 'Urgent API bug', priority: 1, skill: 'api', effortPoints: 1 }, NOW);
    await runAssignment(db, NOW);
    const after = await listRequests(db);
    for (const b of before) expect(after.find((r) => r.id === b.id)).toEqual(b);
  });

  it('concurrent runs never double-assign', async () => {
    await Promise.all([runAssignment(db, NOW), runAssignment(db, NOW), runAssignment(db, NOW)]);
    const used = (await agentsWithUsage(db)).reduce((n, a) => n + a.usedPoints, 0);
    const assignedEffort = (await listRequests(db, { assignment: 'assigned' })).reduce((n, r) => n + r.effortPoints, 0);
    expect(used).toBe(assignedEffort);
    for (const a of await agentsWithUsage(db)) expect(a.remainingPoints).toBeGreaterThanOrEqual(0);
  });

  it('filters by priority and assignment', async () => {
    await runAssignment(db, NOW);
    expect((await listRequests(db, { priority: 1 })).every((r) => r.priority === 1)).toBe(true);
    expect((await listRequests(db, { assignment: 'unassigned' })).map((r) => r.id).sort()).toEqual(['R105', 'R106', 'R108']);
    expect((await listRequests(db, { assignment: 'A1' })).map((r) => r.id).sort()).toEqual(['R102', 'R107']);
  });
});
