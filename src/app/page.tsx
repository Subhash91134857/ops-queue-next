'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { OpsRequest, RunSummary } from '../lib/types';
import { api, type AgentRow } from '../lib/client';
import { StatsBar } from '../components/StatsBar';
import { AgentSummary } from '../components/AgentSummary';
import { QueueFilters } from '../components/QueueFilters';
import { QueueList } from '../components/QueueList';
import { CreateRequestForm } from '../components/CreateRequestForm';
import { AssignmentFeedback } from '../components/AssignmentFeedback';

type Notice = { kind: 'ok' | 'err'; text: string } | undefined;

export default function Page() {
  const [requests, setRequests] = useState<OpsRequest[]>([]);
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [priority, setPriority] = useState('');
  const [assignment, setAssignment] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [summary, setSummary] = useState<RunSummary>();

  const load = useCallback(async () => {
    try {
      const [r, a] = await Promise.all([api<OpsRequest[]>('/api/requests'), api<AgentRow[]>('/api/agents')]);
      setRequests(r); setAgents(a);
    } catch (e) { setNotice({ kind: 'err', text: `Could not load the queue: ${(e as Error).message}` }); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Filters apply to the full list so the totals above stay accurate.
  const visible = useMemo(() => requests.filter((r) =>
    (!priority || r.priority === Number(priority)) &&
    (!assignment || (assignment === 'assigned' ? !!r.assignedTo : assignment === 'unassigned' ? !r.assignedTo : r.assignedTo === assignment)),
  ), [requests, priority, assignment]);

  async function run() {
    setRunning(true); setNotice(undefined);
    try {
      const s = await api<RunSummary>('/api/assignments/run', { method: 'POST' });
      setSummary(s);
      setNotice({ kind: 'ok', text: s.assignedCount ? `${s.assignedCount} request(s) assigned.` : 'Nothing new to assign. Existing assignments are unchanged.' });
      await load();
    } catch (e) { setNotice({ kind: 'err', text: `Assignment failed: ${(e as Error).message}` }); }
    finally { setRunning(false); }
  }

  return (
    <main>
      <header>
        <div><h1>Ops Queue</h1><small>Request triage &amp; assignment</small></div>
        <button onClick={run} disabled={running}>{running ? 'Running…' : 'Run assignment'}</button>
      </header>
      {notice && <p role={notice.kind === 'err' ? 'alert' : 'status'} className={`notice ${notice.kind}`}>{notice.text}</p>}
      <AssignmentFeedback summary={summary} />
      <StatsBar requests={requests} />
      <AgentSummary agents={agents} />
      <CreateRequestForm onCreated={async () => { setNotice({ kind: 'ok', text: 'Request added.' }); await load(); }} />
      <QueueFilters priority={priority} assignment={assignment} agents={agents} onPriority={setPriority} onAssignment={setAssignment} />
      {loading ? <p>Loading…</p> : <QueueList requests={visible} agents={agents} />}
    </main>
  );
}
