import type { AgentRow } from '../lib/client';
import { PRIORITY } from '../lib/labels';

interface Props { priority: string; assignment: string; agents: AgentRow[]; onPriority: (v: string) => void; onAssignment: (v: string) => void }

export function QueueFilters({ priority, assignment, agents, onPriority, onAssignment }: Props) {
  return (
    <section className="filters" aria-label="Filters">
      <label>Priority
        <select value={priority} onChange={(e) => onPriority(e.target.value)}>
          <option value="">All priorities</option>
          {[1, 2, 3].map((p) => <option key={p} value={p}>{PRIORITY[p]}</option>)}
        </select>
      </label>
      <label>Assignment
        <select value={assignment} onChange={(e) => onAssignment(e.target.value)}>
          <option value="">All requests</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option>
          {agents.map((a) => <option key={a.id} value={a.id}>Assigned to {a.name}</option>)}
        </select>
      </label>
    </section>
  );
}
