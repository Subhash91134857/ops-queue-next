'use client';
import { useState, type FormEvent } from 'react';
import { api } from '../lib/client';
import { PRIORITY } from '../lib/labels';
import { SKILLS } from '../lib/types';

/* Client-side checks give instant feedback; the server's validation stays authoritative. */
function check(f: { title: string; effortPoints: string }) {
  const e: Record<string, string> = {};
  const t = f.title.trim();
  if (t.length < 3 || t.length > 120) e.title = 'Title must be 3–120 characters';
  const n = Number(f.effortPoints);
  if (!Number.isInteger(n) || n < 1 || n > 5) e.effortPoints = 'Effort must be a whole number from 1 to 5';
  return e;
}

export function CreateRequestForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [form, setForm] = useState({ title: '', priority: '2', skill: 'api', effortPoints: '1' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: string) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const local = check(form);
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    try {
      await api('/api/requests', { method: 'POST', body: JSON.stringify({ title: form.title, skill: form.skill, priority: Number(form.priority), effortPoints: Number(form.effortPoints) }) });
      setForm((f) => ({ ...f, title: '' }));
      await onCreated();
    } catch (err: any) {
      const next: Record<string, string> = {};
      for (const d of err.details ?? []) next[d.field] = d.message;
      setErrors(Object.keys(next).length ? next : { form: err.message });
    } finally { setSaving(false); }
  }

  return (
    <form onSubmit={submit} className="form" aria-label="Add request" noValidate>
      <label>Title<input value={form.title} onChange={set('title')} maxLength={120} />{errors.title && <em role="alert">{errors.title}</em>}</label>
      <label>Priority<select value={form.priority} onChange={set('priority')}>{[1, 2, 3].map((p) => <option key={p} value={p}>{PRIORITY[p]}</option>)}</select></label>
      <label>Skill<select value={form.skill} onChange={set('skill')}>{SKILLS.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label>Effort (1–5)<input type="number" min={1} max={5} value={form.effortPoints} onChange={set('effortPoints')} />{errors.effortPoints && <em role="alert">{errors.effortPoints}</em>}</label>
      <button disabled={saving}>{saving ? 'Adding…' : 'Add request'}</button>
      {errors.form && <em role="alert">{errors.form}</em>}
    </form>
  );
}
