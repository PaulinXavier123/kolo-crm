import Anthropic from '@anthropic-ai/sdk';
import { config } from '../lib/config.js';
import { q } from '../lib/db.js';
import { providerConfig } from './settings.js';

// Gouvernance IA : minimisation des données transmises (e-mails, téléphones, IBAN masqués), journalisation, désactivable par espace.
export function redact(text: string) {
  let n = 0;
  const out = text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, () => (n++, '[email]'))
    .replace(/\+?\d[\d\s().-]{7,}\d/g, () => (n++, '[téléphone]'))
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g, () => (n++, '[iban]'));
  return { text: out, redactions: n };
}

const SYSTEM = `Tu es l'assistant de KOLO CRM, le CRM interne de Kolo Brand Studio (agence de marque, Côte d'Ivoire).
Réponds en français, de façon professionnelle, claire et actionnable. Tu proposes ; l'utilisateur décide.
Tu ne déclenches jamais toi-même d'action financière, d'envoi ni de suppression : tu rédiges et recommandes seulement.
Les données personnelles ont été masquées ([email], [téléphone]) : ne cherche pas à les deviner.`;

export async function* streamAssistant(workspaceId: string, userId: string, feature: string, prompt: string, context?: string): AsyncGenerator<string> {
  const key = (await providerConfig(workspaceId, 'anthropic'))?.api_key ?? config.ANTHROPIC_API_KEY;
  const { text: safePrompt, redactions: r1 } = redact(prompt);
  const { text: safeCtx, redactions: r2 } = redact(context ?? '');
  let out = '';
  if (!key) {
    // Mode démonstration sans clé : réponse locale déterministe, diffusée progressivement comme une vraie réponse.
    const demo = `Mode démonstration (aucune clé IA configurée).\n\nVoici une proposition pour « ${safePrompt.slice(0, 80)} » :\n\n1. Clarifier l'objectif commercial visé et l'indicateur de réussite.\n2. Cibler le segment le plus chaud (score élevé, interaction récente).\n3. Rédiger un message court, orienté bénéfice client, avec un seul appel à l'action.\n4. Planifier une relance à J+3 pour les non-répondants.\n\nAjoutez votre clé Anthropic dans Intégrations pour des réponses générées par Claude.`;
    for (const w of demo.split(/(\s+)/)) { out += w; yield w; await new Promise((r) => setTimeout(r, 12)); }
    await q('insert into ai_logs (workspace_id,user_id,feature,model,input_chars,output_chars,redactions,status) values ($1,$2,$3,$4,$5,$6,$7,$8)',
      [workspaceId, userId, feature, 'demo', safePrompt.length, out.length, r1 + r2, 'demo']);
    return;
  }
  const client = new Anthropic({ apiKey: key, timeout: 120_000, maxRetries: 2 });
  try {
    const stream = client.beta.messages.stream({
      model: config.AI_MODEL,
      max_tokens: 64000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: safeCtx ? `Contexte CRM :\n${safeCtx}\n\nDemande :\n${safePrompt}` : safePrompt }],
    } as any);
    for await (const event of stream as any) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') { out += event.delta.text; yield event.delta.text; }
    }
    const final: any = await (stream as any).finalMessage();
    if (final.stop_reason === 'refusal') yield '\n\n[La demande a été refusée par le modèle.]';
    await q('insert into ai_logs (workspace_id,user_id,feature,model,input_chars,output_chars,redactions,status) values ($1,$2,$3,$4,$5,$6,$7,$8)',
      [workspaceId, userId, feature, final.model ?? config.AI_MODEL, safePrompt.length + safeCtx.length, out.length, r1 + r2, final.stop_reason ?? 'ok']);
  } catch (e: any) {
    await q('insert into ai_logs (workspace_id,user_id,feature,model,input_chars,output_chars,redactions,status) values ($1,$2,$3,$4,$5,$6,$7,$8)',
      [workspaceId, userId, feature, config.AI_MODEL, safePrompt.length, out.length, r1 + r2, 'error']);
    yield `\n\n[Erreur IA : ${e?.message ?? 'inconnue'}]`;
  }
}

/** Réponse complète (non diffusée) en JSON, pour l'agent de prospection. Renvoie null sans clé ou en cas d'échec : l'appelant bascule sur ses modèles. */
export async function completeJSON<T>(workspaceId: string, userId: string | null, feature: string, system: string, prompt: string, maxTokens = 4000): Promise<T | null> {
  const key = (await providerConfig(workspaceId, 'anthropic'))?.api_key ?? config.ANTHROPIC_API_KEY;
  if (!key) return null;
  const { text: safe, redactions } = redact(prompt);
  const client = new Anthropic({ apiKey: key, timeout: 60_000, maxRetries: 1 });
  let status = 'ok', out = '', model = config.AI_MODEL;
  try {
    const stream = client.beta.messages.stream({
      model: config.AI_MODEL, max_tokens: maxTokens, output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      system, messages: [{ role: 'user', content: safe }],
    } as any);
    const final: any = await (stream as any).finalMessage();
    model = final.model ?? model; status = final.stop_reason ?? 'ok';
    if (final.stop_reason === 'refusal') return null;
    out = (final.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    const m = out.match(/\{[\s\S]*\}/);
    return m ? (JSON.parse(m[0]) as T) : null;
  } catch (e: any) { status = 'error'; console.error('[ia]', String(e?.message).slice(0, 200)); return null; }
  finally {
    await q('insert into ai_logs (workspace_id,user_id,feature,model,input_chars,output_chars,redactions,status) values ($1,$2,$3,$4,$5,$6,$7,$8)',
      [workspaceId, userId, feature, model, safe.length, out.length, redactions, status]).catch(() => {});
  }
}
