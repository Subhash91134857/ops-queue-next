export const SKILLS = ['api', 'ui', 'data', 'security'] as const;
export type Skill = (typeof SKILLS)[number];
export type UnassignedReason = 'no_matching_skill' | 'no_capacity';

export interface Agent { id: string; name: string; skills: string[]; capacityPoints: number }
export interface OpsRequest {
  id: string; title: string; priority: number; skill: string; effortPoints: number; createdAt: string;
  assignedTo: string | null; assignedAt: string | null; unassignedReason: UnassignedReason | null;
}
export interface RunSummary {
  assignedCount: number; assigned: { requestId: string; agentId: string }[];
  unassignedCount: number; unassigned: { requestId: string; reason: UnassignedReason }[]; unassignedIds: string[];
}
