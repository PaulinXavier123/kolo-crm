'use client';
import { useRef, useState } from 'react';
import { ApiError, streamAI } from '@/lib/api';
import { Button } from '../ui';

/** Réponse IA affichée token par token (règle 13). Le texte reste une suggestion : l'humain décide. */
export default function AiBox({ feature, prompt, contactId, conversationId, label = 'Générer avec l’IA' }: { feature: string; prompt: string; contactId?: string; conversationId?: string; label?: string }) {
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const go = async () => {
    setText(''); setErr(null); setBusy(true); ctrl.current = new AbortController();
    try { await streamAI({ feature, prompt, contactId, conversationId }, (t) => setText((x) => x + t), ctrl.current.signal); }
    catch (e) { if ((e as Error).name !== 'AbortError') setErr(e instanceof ApiError ? e.message : 'IA indisponible'); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><Button size="sm" variant="soft" onClick={go} disabled={busy}>{busy ? 'Rédaction…' : label}</Button>{busy && <Button size="sm" variant="ghost" onClick={() => ctrl.current?.abort()}>Arrêter</Button>}</div>
      {err && <p className="text-sm text-danger">{err}</p>}
      {text && <div className="whitespace-pre-wrap rounded-xl bg-mist p-4 text-sm leading-relaxed" aria-live="polite">{text}{busy && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-ink align-middle" />}</div>}
      {text && !busy && <p className="text-xs text-muted">Suggestion générée par l’IA : relisez et validez avant tout usage.</p>}
    </div>
  );
}
