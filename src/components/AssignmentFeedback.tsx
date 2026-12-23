import type { RunSummary } from '../lib/types';
import { REASON_LABEL } from '../lib/labels';

export function AssignmentFeedback({ summary }: { summary?: RunSummary }) {
  if (!summary) return null;
  return (
    <section className="summary" aria-label="Last run summary">
      <strong>Last run:</strong> {summary.assignedCount} newly assigned, {summary.unassignedCount} left unassigned.
      {summary.unassigned.length > 0 && (
        <ul>{summary.unassigned.map((u) => <li key={u.requestId}><b>{u.requestId}</b>: {REASON_LABEL[u.reason]}</li>)}</ul>
      )}
    </section>
  );
}
