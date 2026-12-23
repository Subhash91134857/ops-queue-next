import { z } from 'zod';
import { SKILLS } from './types';

export const createRequestSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120, 'Title must be at most 120 characters'),
  priority: z.number().int().min(1).max(3),
  skill: z.enum(SKILLS),
  effortPoints: z.number().int().min(1).max(5),
}).strict();

export const listFilterSchema = z.object({
  priority: z.coerce.number().int().min(1).max(3).optional(),
  assignment: z.string().trim().min(1).max(20).optional(), // 'assigned' | 'unassigned' | agent id
});
