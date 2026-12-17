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
  to = normalizePhone(to);
  const payload = msg.template
    ? { messaging_product: 'whatsapp', to, type: 'template', template: { name: msg.template, language: { code: msg.lang ?? 'fr' },
        components: msg.variables?.length ? [{ type: 'body', parameters: msg.variables.map((v) => ({ type: 'text', text: v })) }] : [] } }
    : { messaging_product: 'whatsapp', to, type: 'text', text: { body: msg.text } };
  const res = await fetchWithTimeout(`https://graph.facebook.com/v21.0/${c.phone_number_id}/messages`, {
    method: 'POST', headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(metaError(res.status, (await res.text()).slice(0, 400)));
  const j = (await res.json()) as { messages: { id: string }[] };
  return { provider: 'whatsapp', messageId: j.messages[0].id };
}

export async function listWhatsAppTemplates(workspaceId: string) {
  const c = await providerConfig(workspaceId, 'whatsapp');
  if (!c?.waba_id) return { sandbox: true, templates: [{ name: 'bienvenue', status: 'APPROVED', category: 'MARKETING' }, { name: 'rappel_rdv', status: 'APPROVED', category: 'UTILITY' }] };
  const res = await fetchWithTimeout(`https://graph.facebook.com/v21.0/${c.waba_id}/message_templates?fields=name,status,category,language`, { headers: { authorization: `Bearer ${c.token}` } });
  if (!res.ok) throw new Error(metaError(res.status, (await res.text()).slice(0, 400)));
  return { sandbox: false, templates: ((await res.json()) as any).data };
}

// Numéro au format international sans « + », espaces ni tirets (ex. 2250700000000). Les numéros ivoiriens à 10 chiffres reçoivent l'indicatif 225.
export function normalizePhone(raw: string): string {
  let d = String(raw).replace(/[^\d]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 10 && /^0[1579]/.test(d)) d = '225' + d;
  return d;
}

// Erreurs Meta traduites en consignes compréhensibles.
export function metaError(status: number, body: string): string {
  let code = 0; let msg = '';
  try { const e = JSON.parse(body).error ?? {}; code = Number(e.code ?? 0); msg = String(e.error_user_msg ?? e.message ?? ''); } catch { msg = body; }
  if (code === 190 || status === 401) return 'Jeton Meta expiré ou invalide : utilisez un jeton permanent d\'utilisateur système (voir le guide), pas le jeton temporaire de 24 h.';
  if (code === 131030) return 'Ce numéro n\'est pas autorisé : avec le numéro de test Meta, ajoutez d\'abord le destinataire dans WhatsApp → Configuration de l\'API → champ « À » (5 numéros maximum).';
  if (code === 132001) return 'Modèle de message introuvable ou pas encore approuvé par Meta pour cette langue.';
  if (code === 131047) return 'Plus de 24 h depuis le dernier message de ce contact : seul un modèle approuvé peut lui être envoyé.';
  if (code === 100 && /phone|id/i.test(msg)) return 'Identifiant du numéro (Phone number ID) ou du compte (WABA ID) incorrect.';
  if (code === 10 || code === 200) return 'Permissions manquantes sur le jeton : cochez whatsapp_business_messaging et whatsapp_business_management.';
  if (code === 131042) return 'Paiement non configuré dans Meta : ajoutez un moyen de paiement au compte WhatsApp Business.';
  return `Meta ${status}${code ? ` (code ${code})` : ''} : ${msg.slice(0, 200)}`;
}
