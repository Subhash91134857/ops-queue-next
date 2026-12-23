import type { OpsRequest } from '../lib/types';

export function StatsBar({ requests }: { requests: OpsRequest[] }) {
  const assigned = requests.filter((r) => r.assignedTo).length;
  return (
    <section className="stats" aria-label="Queue totals">
      <div className="card"><small>Total</small><strong>{requests.length}</strong></div>
      <div className="card"><small>Assigned</small><strong className="ok-text">{assigned}</strong></div>
      <div className="card"><small>Unassigned</small><strong className="warn-text">{requests.length - assigned}</strong></div>
    </section>
  );
}
