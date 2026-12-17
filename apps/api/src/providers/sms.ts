import { config } from '../lib/config.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';
import type { SendResult } from './email.js';

// Plusieurs fournisseurs SMS interchangeables : Orange SMS API (Côte d'Ivoire), Twilio, bac à sable.
export async function sendSms(workspaceId: string, to: string, body: string): Promise<SendResult> {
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
