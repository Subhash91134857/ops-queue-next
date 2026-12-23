import type { Agent, OpsRequest, UnassignedReason } from './types';

/* IDs compare "naturally" so R99 < R100 (assumption A4). */
const byId = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

export function compareRequests(a: OpsRequest, b: OpsRequest) {
  return a.priority - b.priority || Date.parse(a.createdAt) - Date.parse(b.createdAt) || byId(a.id, b.id);
}

export interface Plan {
  assignments: { requestId: string; agentId: string }[];
  unassigned: { requestId: string; reason: UnassignedReason }[];
}

/*
  Pure and deterministic. Only unassigned requests are processed; existing assignments are never
 changed, but their effort counts against capacity. Does not mutate its inputs.
 */
export function planAssignments(requests: OpsRequest[], agents: Agent[]): Plan {
  const remaining = new Map(agents.map((a) => [a.id, a.capacityPoints]));
  for (const r of requests)
    if (r.assignedTo && remaining.has(r.assignedTo)) remaining.set(r.assignedTo, remaining.get(r.assignedTo)! - r.effortPoints);

  const plan: Plan = { assignments: [], unassigned: [] };
  for (const r of requests.filter((x) => !x.assignedTo).sort(compareRequests)) {
    const skilled = agents.filter((a) => a.skills.includes(r.skill));
    if (!skilled.length) { plan.unassigned.push({ requestId: r.id, reason: 'no_matching_skill' }); continue; }

    const eligible = skilled
      .filter((a) => remaining.get(a.id)! >= r.effortPoints)
      .sort((a, b) => remaining.get(b.id)! - remaining.get(a.id)! || byId(a.id, b.id)); // most capacity left after, then lowest agent ID
    if (!eligible.length) { plan.unassigned.push({ requestId: r.id, reason: 'no_capacity' }); continue; }

    const chosen = eligible[0];
    remaining.set(chosen.id, remaining.get(chosen.id)! - r.effortPoints);
    plan.assignments.push({ requestId: r.id, agentId: chosen.id });
  }
  return plan;
}
