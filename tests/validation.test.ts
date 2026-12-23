import { describe, expect, it } from 'vitest';
import { createRequestSchema, listFilterSchema } from '../src/lib/validation';

const ok = { title: 'Fix login', priority: 1, skill: 'api', effortPoints: 3 };

describe('create request validation', () => {
  it('accepts a valid request and trims the title', () => {
    expect(createRequestSchema.parse({ ...ok, title: '  Fix login  ' }).title).toBe('Fix login');
  });
  it.each([
    ['short title', { title: 'ab' }], ['long title', { title: 'x'.repeat(121) }], ['blank title', { title: '   ' }],
    ['priority 0', { priority: 0 }], ['priority 4', { priority: 4 }], ['string priority', { priority: '1' }],
    ['unknown skill', { skill: 'ops' }], ['effort 0', { effortPoints: 0 }], ['effort 6', { effortPoints: 6 }],
    ['fractional effort', { effortPoints: 2.5 }], ['client-supplied id', { id: 'R1' }], ['client-supplied createdAt', { createdAt: 'x' }],
  ])('rejects %s', (_n, patch) => {
    expect(createRequestSchema.safeParse({ ...ok, ...patch }).success).toBe(false);
  });
  it('rejects a missing field', () => {
    const { skill, ...rest } = ok; void skill;
    expect(createRequestSchema.safeParse(rest).success).toBe(false);
  });
  it('validates list filters', () => {
    expect(listFilterSchema.parse({ priority: '2', assignment: 'unassigned' })).toEqual({ priority: 2, assignment: 'unassigned' });
    expect(listFilterSchema.safeParse({ priority: '9' }).success).toBe(false);
  });
});
