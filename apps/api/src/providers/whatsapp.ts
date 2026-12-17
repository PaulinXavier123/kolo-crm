import { config } from '../lib/config.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';
import type { SendResult } from './email.js';

// API officielle WhatsApp Business Platform (Cloud API de Meta).
// Hors fenêtre de 24 h, seuls les modèles approuvés par Meta peuvent être envoyés.
export async function sendWhatsApp(workspaceId: string, to: string, msg: { text?: string; template?: string; lang?: string; variables?: string[] }): Promise<SendResult> {
  const c = (await providerConfig(workspaceId, 'whatsapp')) ?? (config.WHATSAPP_TOKEN ? { token: config.WHATSAPP_TOKEN, phone_number_id: config.WHATSAPP_PHONE_NUMBER_ID! } : null);
  if (!c) {
    console.info(`[whatsapp:sandbox] → ${to} ${msg.template ? `modèle ${msg.template}` : msg.text?.slice(0, 60)}`);
    return { provider: 'sandbox', messageId: `sbx-${Date.now()}-${Math.random().toString(36).slice(2)}` };
  }
  const payload = msg.template
    ? { messaging_product: 'whatsapp', to, type: 'template', template: { name: msg.template, language: { code: msg.lang ?? 'fr' },
        components: msg.variables?.length ? [{ type: 'body', parameters: msg.variables.map((v) => ({ type: 'text', text: v })) }] : [] } }
    : { messaging_product: 'whatsapp', to, type: 'text', text: { body: msg.text } };
  const res = await fetchWithTimeout(`https://graph.facebook.com/v21.0/${c.phone_number_id}/messages`, {
    method: 'POST', headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { messages: { id: string }[] };
  return { provider: 'whatsapp', messageId: j.messages[0].id };
}

export async function listWhatsAppTemplates(workspaceId: string) {
  const c = await providerConfig(workspaceId, 'whatsapp');
  if (!c?.waba_id) return { sandbox: true, templates: [{ name: 'bienvenue', status: 'APPROVED', category: 'MARKETING' }, { name: 'rappel_rdv', status: 'APPROVED', category: 'UTILITY' }] };
  const res = await fetchWithTimeout(`https://graph.facebook.com/v21.0/${c.waba_id}/message_templates?fields=name,status,category,language`, { headers: { authorization: `Bearer ${c.token}` } });
  if (!res.ok) throw new Error(`Meta ${res.status}`);
  return { sandbox: false, templates: ((await res.json()) as any).data };
}
