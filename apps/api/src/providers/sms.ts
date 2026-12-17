import { config } from '../lib/config.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';
import type { SendResult } from './email.js';
import { normalizePhone } from './whatsapp.js';

// Plusieurs fournisseurs SMS interchangeables : Orange SMS API (Côte d'Ivoire), Brevo SMS, Twilio, bac à sable.
export async function sendSms(workspaceId: string, rawTo: string, body: string, kind: 'marketing' | 'transactional' = 'transactional'): Promise<SendResult> {
  const digits = normalizePhone(rawTo); const to = '+' + digits;
  const orange = (await providerConfig(workspaceId, 'orange_sms')) ?? (config.ORANGE_SMS_CLIENT_ID ? { client_id: config.ORANGE_SMS_CLIENT_ID, client_secret: config.ORANGE_SMS_CLIENT_SECRET!, sender: config.ORANGE_SMS_SENDER! } : null);
  if (orange) {
    const tok = await fetchWithTimeout('https://api.orange.com/oauth/v3/token', {
      method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(`${orange.client_id}:${orange.client_secret}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials' });
    if (!tok.ok) throw new Error(`Orange OAuth ${tok.status}`);
    const { access_token } = (await tok.json()) as { access_token: string };
    const sender = encodeURIComponent(`tel:${orange.sender}`);
    const res = await fetchWithTimeout(`https://api.orange.com/smsmessaging/v1/outbound/${sender}/requests`, {
      method: 'POST', headers: { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ outboundSMSMessageRequest: { address: `tel:${to}`, senderAddress: `tel:${orange.sender}`, outboundSMSTextMessage: { message: body } } }) });
    if (!res.ok) throw new Error(`Orange SMS ${res.status}`);
    return { provider: 'orange_sms', messageId: `or-${Date.now()}` };
  }
  const bsms = await providerConfig(workspaceId, 'brevo_sms');
  if (bsms) {
    const key = bsms.api_key || (await providerConfig(workspaceId, 'brevo'))?.api_key || config.BREVO_API_KEY;
    if (!key) throw new Error('Clé API Brevo absente : configurez d\'abord le connecteur Brevo (e-mail) ou indiquez une clé dans Brevo SMS.');
    const res = await fetchWithTimeout('https://api.brevo.com/v3/transactionalSMS/sms', {
      method: 'POST', headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: (bsms.sender || 'Kolo').slice(0, 11), recipient: digits, content: body, type: kind, unicodeEnabled: /[^\x00-\x7F]/.test(body) }) });
    if (!res.ok) throw new Error(brevoSmsError(res.status, (await res.text()).slice(0, 300)));
    const j = (await res.json()) as { messageId?: number | string; reference?: string };
    return { provider: 'brevo_sms', messageId: String(j.messageId ?? j.reference ?? `bs-${Date.now()}`) };
  }
  const tw = (await providerConfig(workspaceId, 'twilio')) ?? (config.TWILIO_ACCOUNT_SID ? { account_sid: config.TWILIO_ACCOUNT_SID, auth_token: config.TWILIO_AUTH_TOKEN!, from: config.TWILIO_FROM! } : null);
  if (tw) {
    const res = await fetchWithTimeout(`https://api.twilio.com/2010-04-01/Accounts/${tw.account_sid}/Messages.json`, {
      method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(`${tw.account_sid}:${tw.auth_token}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: to, From: tw.from, Body: body, StatusCallback: `${config.API_PUBLIC_URL}/api/v1/hooks/twilio/status` }) });
    if (!res.ok) throw new Error(`Twilio ${res.status}`);
    const j = (await res.json()) as { sid: string };
    return { provider: 'twilio', messageId: j.sid };
  }
  console.info(`[sms:sandbox] → ${to} : ${body.slice(0, 60)}`);
  return { provider: 'sandbox', messageId: `sbx-${Date.now()}-${Math.random().toString(36).slice(2)}` };
}

export function brevoSmsError(status: number, body: string): string {
  if (status === 402 || /credit/i.test(body)) return 'Crédits SMS Brevo insuffisants : achetez des crédits dans Brevo (menu de votre compte → Plans et facturation → SMS).';
  if (/unrecogni[sz]ed IP|IP address/i.test(body)) return 'Brevo bloque l\'adresse IP du serveur : dans Brevo, Paramètres → Sécurité → IP autorisées, désactivez le blocage.';
  if (status === 401) return 'Clé API Brevo refusée : vérifiez la clé du connecteur Brevo.';
  if (/sender/i.test(body)) return 'Nom d\'expéditeur SMS refusé : 11 caractères maximum, lettres et chiffres sans espace ni accent (ex. KoloBrand).';
  if (/recipient|number/i.test(body)) return 'Numéro de destinataire invalide : vérifiez le numéro du contact.';
  return `Brevo SMS ${status} : ${body.slice(0, 200)}`;
}
