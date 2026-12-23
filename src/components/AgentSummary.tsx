import type { AgentRow } from '../lib/client';

export function AgentSummary({ agents }: { agents: AgentRow[] }) {
  return (
    <section className="agents" aria-label="Agents">
      {agents.map((a) => (
        <div className="card" key={a.id}>
          <b>{a.name}</b> <small>({a.id}) · {a.skills.join(', ')}</small>
          <meter min={0} max={a.capacityPoints} value={a.usedPoints} aria-label={`${a.name} capacity used`} />
          <small>{a.usedPoints}/{a.capacityPoints} used · {a.remainingPoints} free</small>
        </div>
      ))}
    </section>
  );
}
