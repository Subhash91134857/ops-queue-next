export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error ?? `HTTP ${res.status}`), { details: body.details as { field: string; message: string }[] | undefined });
  return body as T;
}
export interface AgentRow { id: string; name: string; skills: string[]; capacityPoints: number; usedPoints: number; remainingPoints: number }
