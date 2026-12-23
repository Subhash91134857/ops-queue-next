import type { OpsRequest } from './types';

export const PRIORITY: Record<number, string> = { 1: 'P1 · High', 2: 'P2 · Medium', 3: 'P3 · Low' };
export const REASON_LABEL = { no_matching_skill: 'No matching skill', no_capacity: 'No capacity' } as const;

/* Human-readable explanation of why a request is unassigned. */
export function explainUnassigned(r: Pick<OpsRequest, 'skill' | 'effortPoints' | 'unassignedReason'>): string {
  const s = r.skill;
  if (r.unassignedReason === 'no_matching_skill') return `No agent has the ${s} skill.`;
  if (r.unassignedReason === 'no_capacity')
    return `${s.toUpperCase()}-skilled agents don't have ${r.effortPoints} free point${r.effortPoints > 1 ? 's' : ''}.`;
  return 'Not assigned yet. Run assignment.';
}
