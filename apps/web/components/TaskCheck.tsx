'use client';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { cx, useToast } from './ui';

// Règle 14 — case « terminée » optimiste : l'état change au clic, la requête part ensuite,
// et l'état d'origine revient (avec un message) si le serveur refuse.
export default function TaskCheck({ task, invalidate, compact }: { task: { id: string; title: string; status: string }; invalidate?: unknown[]; compact?: boolean }) {
  const qc = useQueryClient(); const toast = useToast();
  const [status, setStatus] = useState(task.status);
  useEffect(() => setStatus(task.status), [task.status]);
  const done = status === 'done';
  const toggle = async () => {
    const prev = status; const next = done ? 'todo' : 'done';
    setStatus(next);
    try {
      await api(`/tasks/${task.id}`, { method: 'PATCH', body: { status: next } });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      if (invalidate) qc.invalidateQueries({ queryKey: invalidate });
    } catch (e) {
      setStatus(prev);
      toast(e instanceof ApiError ? e.message : 'Mise à jour impossible', 'error');
    }
  };
  return (
    <label className="flex cursor-pointer items-center gap-2" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" checked={done} onChange={toggle} className="size-4 accent-ink" aria-label={`Marquer « ${task.title} » comme ${done ? 'à faire' : 'terminée'}`} />
      {!compact && <span className={cx(done && 'text-muted line-through')}>{task.title}</span>}
    </label>
  );
}
