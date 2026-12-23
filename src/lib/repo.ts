import { readFileSync, existsSync } from 'node:fs';
import { planAssignments } from './engine';
import type { DB, Queryable } from './database';
import type { Agent, OpsRequest, RunSummary } from './types';

const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
const toRequest = (r: any): OpsRequest => ({
  id: r.id,
  title: r.title,
  priority: r.priority,
  skill: r.skill,
  effortPoints: r.effort_points,
  createdAt: iso(r.created_at)!,
  assignedTo: r.assigned_to,
  assignedAt: iso(r.assigned_at),
  unassignedReason: r.unassigned_reason,
});
const toAgent = (a: any): Agent => ({
  id: a.id,
  name: a.name,
  skills: a.skills,
  capacityPoints: a.capacity_points
});

export async function listAgents(q: Queryable): Promise<Agent[]> {
  return (
    await q.query('SELECT * FROM agents ORDER BY id')
  ).rows.map(toAgent);
}

/* Queue order: priority, createdAt, id. assignment = 'assigned' | 'unassigned' | agent id. */
export async function listRequests(q: Queryable, f: { priority?: number; assignment?: string } = {}): Promise<OpsRequest[]> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (f.priority) {
    args.push(f.priority); where.push(`priority = $${args.length}`);
  }
  if (f.assignment === 'assigned')
    where.push('assigned_to IS NOT NULL');
  else
    if (f.assignment === 'unassigned')
      where.push('assigned_to IS NULL');
    else if (f.assignment) {
      args.push(f.assignment);
      where.push(`assigned_to = $${args.length}`);
    }
  const sql = `
  SELECT * FROM requests ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY priority, created_at, id
  `;
  return (await q.query(sql, args))
    .rows.map(toRequest);
}

export async function agentsWithUsage(q: Queryable) {
  const [agents, requests] = await Promise.all([listAgents(q), listRequests(q, { assignment: 'assigned' })]);
  return agents.map((a) => {
    const mine = requests.filter((r) => r.assignedTo === a.id);
    const used = mine.reduce((n, r) => n + r.effortPoints, 0);
    return { ...a, usedPoints: used, remainingPoints: a.capacityPoints - used, assignedRequestIds: mine.map((r) => r.id) };
  });
}

/* ID and createdAt are generated on the server (never trusted from the client). */
export async function createRequest(q: Queryable, input: { title: string; priority: number; skill: string; effortPoints: number }, now: string) {
  const { rows } = await q.query("SELECT 'R' || nextval('request_seq')::text AS id");
  await q.query('INSERT INTO requests (id,title,priority,skill,effort_points,created_at) VALUES ($1,$2,$3,$4,$5,$6)',
    [rows[0].id, input.title, input.priority, input.skill, input.effortPoints, now]);
  return (await listRequests(q)).find((r) => r.id === rows[0].id)!;
}

/*
  One transaction guarded by an advisory lock, so concurrent runs cannot double-assign.
  Existing assignments are never touched; only unassigned rows are updated.
 */
export function runAssignment(db: DB, now: string): Promise<RunSummary> {
  return db.tx(async (q) => {
    await q.query('SELECT pg_advisory_xact_lock(727001)');
    const plan = planAssignments(await listRequests(q), await listAgents(q));
    for (const a of plan.assignments)
      await q.query('UPDATE requests SET assigned_to=$1, assigned_at=$2, unassigned_reason=NULL WHERE id=$3 AND assigned_to IS NULL', [a.agentId, now, a.requestId]);
    for (const u of plan.unassigned)
      await q.query('UPDATE requests SET unassigned_reason=$1 WHERE id=$2 AND assigned_to IS NULL', [u.reason, u.requestId]);
    return {
      assignedCount: plan.assignments.length, assigned: plan.assignments,
      unassignedCount: plan.unassigned.length, unassigned: plan.unassigned, unassignedIds: plan.unassigned.map((u) => u.requestId),
    };
  });
}


export async function seedIfEmpty(db: DB, seedPath: string) {
  const count = async (t: string) => (await db.query(`SELECT COUNT(*)::int AS c FROM ${t}`)).rows[0].c as number;
  if ((await count('requests')) || (await count('agents')) || !existsSync(seedPath)) return;
  const seed = JSON.parse(readFileSync(seedPath, 'utf8'));
  await db.tx(async (q) => {
    for (const a of seed.agents)
      await q.query('INSERT INTO agents (id,name,skills,capacity_points) VALUES ($1,$2,$3,$4)', [a.id, a.name, a.skills, a.capacityPoints]);
    for (const r of seed.requests)
      await q.query('INSERT INTO requests (id,title,priority,skill,effort_points,created_at) VALUES ($1,$2,$3,$4,$5,$6)',
        [r.id, r.title, r.priority, r.skill, r.effortPoints, r.createdAt]);
  });
}
