import type { OpsRequest } from '../lib/types';
import type { AgentRow } from '../lib/client';
import { PRIORITY, REASON_LABEL, explainUnassigned } from '../lib/labels';

/* Cards rather than a wide table, so the queue stays usable on narrow screens. */
export function QueueList({ requests, agents }: { requests: OpsRequest[]; agents: AgentRow[] }) {
  if (requests.length === 0) return <p className="empty">No requests match these filters.</p>;
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  return (
    <ul className="list">
      {requests.map((r) => (
        <li key={r.id} className="card">
          <div className="row"><b>{r.id}</b><span className={`badge p${r.priority}`}>{PRIORITY[r.priority]}</span></div>
          <div>{r.title}</div>
          <small>{r.skill} · {r.effortPoints} pt · {new Date(r.createdAt).toISOString().slice(0, 16).replace('T', ' ')} UTC</small>
          {r.assignedTo
            ? <div className="ok-text">Assigned to {name(r.assignedTo)}</div>
            : <div className="warn-text">
                Unassigned{r.unassignedReason && <> · {REASON_LABEL[r.unassignedReason]}</>}
                <div><small>{explainUnassigned(r)}</small></div>
              </div>}
        </li>
      ))}
    </ul>
  );
}
