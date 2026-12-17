import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { one, q } from '../lib/db.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { forbidden, notFound } from '../lib/errors.js';
import { streamAssistant } from '../providers/ai.js';

const FEATURES = ['write', 'campaign', 'subject_lines', 'rephrase', 'summarize_conversation', 'summarize_contact', 'sales_analysis', 'follow_up', 'segment_help', 'report_question'] as const;

// Règle 13 : réponses IA diffusées en continu (Server-Sent Events), affichées token par token.
export async function aiRoutes(app: FastifyInstance) {
  app.post('/api/v1/ai/stream', { preHandler: requirePerm('ai', 'create'), config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, rep) => {
    const ctx = ctxOf(req);
    const b = z.object({ feature: z.enum(FEATURES), prompt: z.string().min(1).max(8000), contactId: z.string().uuid().optional(), conversationId: z.string().uuid().optional() }).parse(req.body);
    const ws = await one<any>('select ai_enabled from workspaces where id=$1', [ctx.workspaceId]);
    if (!ws?.ai_enabled) throw forbidden('Les fonctions IA sont désactivées par l\'administrateur');
    let context = '';
    if (b.contactId) {
      // Seules les données utiles sont transmises : pas d'e-mail ni de téléphone (et masquage automatique en plus).
      const [c, acts] = await Promise.all([
        one<any>(`select c.first_name, c.job_title, c.city, c.status, c.score, c.tags, co.name as company, co.industry from contacts c left join companies co on co.id=c.company_id where c.id=$1 and c.workspace_id=$2`, [b.contactId, ctx.workspaceId]),
        q<any>(`select type, subject, occurred_at from activities where contact_id=$1 and workspace_id=$2 order by occurred_at desc limit 15`, [b.contactId, ctx.workspaceId]),
      ]);
      if (!c) throw notFound('Contact');
      context = `Contact : ${c.first_name ?? ''}, ${c.job_title ?? ''} chez ${c.company ?? '—'} (${c.industry ?? '—'}), ${c.city ?? ''}. Statut : ${c.status}, score ${c.score}, tags : ${c.tags.join(', ')}.\nDernières activités :\n${acts.map((a) => `- ${new Date(a.occurred_at).toLocaleDateString('fr-FR')} ${a.type} : ${a.subject}`).join('\n')}`;
    }
    if (b.conversationId) {
      const msgs = await q<any>(`select m.direction, m.body from conversation_messages m join conversations c on c.id=m.conversation_id where c.id=$1 and c.workspace_id=$2 order by m.created_at desc limit 30`, [b.conversationId, ctx.workspaceId]);
      context += `\nConversation (du plus récent au plus ancien) :\n${msgs.map((m) => `${m.direction === 'in' ? 'Client' : 'Kolo'} : ${m.body.slice(0, 600)}`).join('\n')}`;
    }
    rep.raw.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    const abort = new AbortController(); req.raw.on('close', () => abort.abort());
    for await (const chunk of streamAssistant(ctx.workspaceId, ctx.userId!, b.feature, b.prompt, context)) {
      if (abort.signal.aborted) break;
      rep.raw.write(`data: ${JSON.stringify({ t: chunk })}\n\n`);
    }
    rep.raw.write('data: [DONE]\n\n'); rep.raw.end();
    return rep;
  });
  app.get('/api/v1/ai/logs', { preHandler: requirePerm('admin', 'read') }, async (req) =>
    q(`select l.feature, l.model, l.input_chars, l.output_chars, l.redactions, l.status, l.created_at, u.name as user_name from ai_logs l left join users u on u.id=l.user_id where l.workspace_id=$1 order by l.created_at desc limit 100`, [ctxOf(req).workspaceId]));
}
