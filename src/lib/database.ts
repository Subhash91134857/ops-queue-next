
export interface Queryable { query<T = any>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }> }
export interface DB extends Queryable { tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>; close(): Promise<void> }

export async function migrate(q: Queryable) {
  await q.query(`CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, skills TEXT[] NOT NULL, capacity_points INTEGER NOT NULL CHECK (capacity_points >= 0))`);
  await q.query(`CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
    priority SMALLINT NOT NULL CHECK (priority BETWEEN 1 AND 3),
    skill TEXT NOT NULL CHECK (skill IN ('api','ui','data','security')),
    effort_points SMALLINT NOT NULL CHECK (effort_points BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ NOT NULL,
    assigned_to TEXT REFERENCES agents(id), assigned_at TIMESTAMPTZ,
    unassigned_reason TEXT CHECK (unassigned_reason IN ('no_matching_skill','no_capacity')))`);
  await q.query('CREATE INDEX IF NOT EXISTS idx_requests_assigned_to ON requests(assigned_to)');
  await q.query('CREATE SEQUENCE IF NOT EXISTS request_seq START 110'); // seed uses R101-R109
}
