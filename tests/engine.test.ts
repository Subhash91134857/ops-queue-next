import { describe, expect, it } from 'vitest';
import { planAssignments } from '../src/lib/engine';
import type { Agent, OpsRequest } from '../src/lib/types';

const req = (o: Partial<OpsRequest> & { id: string }): OpsRequest => ({
  title: o.id, priority: 2, skill: 'api', effortPoints: 1, createdAt: '2026-11-10T09:00:00Z',
  assignedTo: null, assignedAt: null, unassignedReason: null, ...o,
});
const agent = (id: string, skills: string[], capacityPoints: number): Agent => ({ id, name: id, skills, capacityPoints });
const who = (p: ReturnType<typeof planAssignments>) => Object.fromEntries(p.assignments.map((a) => [a.requestId, a.agentId]));

describe('skill and capacity rules', () => {
  it('records no_matching_skill when no agent has the skill', () => {
    const p = planAssignments([req({ id: 'R1', skill: 'security' })], [agent('A1', ['api'], 5)]);
    expect(p.unassigned).toEqual([{ requestId: 'R1', reason: 'no_matching_skill' }]);
  });

  it('records no_capacity when the skill exists but capacity is too small', () => {
    const p = planAssignments([req({ id: 'R1', effortPoints: 3 })], [agent('A1', ['api'], 2)]);
    expect(p.unassigned).toEqual([{ requestId: 'R1', reason: 'no_capacity' }]);
  });

  it('allows an exact fit (remaining == effort)', () => {
    expect(who(planAssignments([req({ id: 'R1', effortPoints: 2 })], [agent('A1', ['api'], 2)]))).toEqual({ R1: 'A1' });
  });

  it('counts effort of already-assigned requests against capacity', () => {
    const p = planAssignments(
      [req({ id: 'R1', effortPoints: 3, assignedTo: 'A1' }), req({ id: 'R2', effortPoints: 2 })],
      [agent('A1', ['api'], 4)],
    );
    expect(p.unassigned[0]).toEqual({ requestId: 'R2', reason: 'no_capacity' });
  });
});

describe('ordering and tie-breaking', () => {
  it('picks the agent with the most capacity remaining after assignment', () => {
    const p = planAssignments([req({ id: 'R1', effortPoints: 2 })], [agent('A1', ['api'], 3), agent('A2', ['api'], 5)]);
    expect(who(p)).toEqual({ R1: 'A2' });
  });

  it('breaks agent ties by lowest agent ID', () => {
    const p = planAssignments([req({ id: 'R1' })], [agent('A3', ['api'], 4), agent('A2', ['api'], 4), agent('A10', ['api'], 4)]);
    expect(who(p)).toEqual({ R1: 'A2' });
  });

  it('processes priority, then createdAt, then request ID', () => {
    const p = planAssignments([
      req({ id: 'R5', priority: 2, createdAt: '2026-11-10T09:00:00Z' }),
      req({ id: 'R4', priority: 2, createdAt: '2026-11-10T09:00:00Z' }),
      req({ id: 'R3', priority: 2, createdAt: '2026-11-10T08:00:00Z' }),
      req({ id: 'R9', priority: 1, createdAt: '2026-11-10T10:00:00Z' }),
    ], [agent('A1', ['api'], 10)]);
    expect(p.assignments.map((a) => a.requestId)).toEqual(['R9', 'R3', 'R4', 'R5']);
  });

  it('compares IDs naturally (R99 before R100)', () => {
    const p = planAssignments([req({ id: 'R100' }), req({ id: 'R99' })], [agent('A1', ['api'], 5)]);
    expect(p.assignments.map((a) => a.requestId)).toEqual(['R99', 'R100']);
  });

  it('is independent of input order and does not mutate inputs', () => {
    const rs = Array.from({ length: 10 }, (_, i) => req({ id: `R${100 + i}`, priority: (i % 3) + 1, skill: ['api', 'ui'][i % 2], effortPoints: (i % 3) + 1 }));
    const ags = [agent('A1', ['api', 'ui'], 6), agent('A2', ['api'], 5)];
    const snapshot = JSON.stringify([rs, ags]);
    const base = planAssignments(rs, ags);
    for (let i = 0; i < 20; i++) expect(planAssignments([...rs].sort(() => Math.random() - 0.5), ags)).toEqual(base);
    expect(JSON.stringify([rs, ags])).toBe(snapshot);
  });
});

describe('re-runs', () => {
  it('never changes an existing assignment and assigns nothing new when nothing changed', () => {
    const ags = [agent('A1', ['api'], 4), agent('A2', ['api'], 5)];
    const rs = [req({ id: 'R1', effortPoints: 3, assignedTo: 'A1' }), req({ id: 'R2', effortPoints: 5, assignedTo: 'A2' })];
    expect(planAssignments(rs, ags)).toEqual({ assignments: [], unassigned: [] });
  });
});
