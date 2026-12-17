import nodemailer from 'nodemailer';
import { config } from '../lib/config.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';

export type EmailInput = { to: string; subject: string; html: string; text?: string; fromName?: string; fromEmail?: string; headers?: Record<string, string> };
export type SendResult = { provider: string; messageId: string };

// Moteur multi-fournisseurs : Brevo (API) → SMTP → bac à sable. Remplaçable sans toucher au reste du code.
export async function sendEmail(workspaceId: string, m: EmailInput): Promise<SendResult> {
  const brevo = (await providerConfig(workspaceId, 'brevo'))?.api_key ?? config.BREVO_API_KEY;
  const from = { name: m.fromName ?? 'Kolo Brand Studio', email: m.fromEmail ?? config.MAIL_FROM.match(/<(.+)>/)?.[1] ?? 'no-reply@kolobrandstudio.com' };
  if (brevo) {
    const res = await fetchWithTimeout('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': brevo, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: from, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text, headers: m.headers }),
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const j = (await res.json()) as { messageId: string };
    return { provider: 'brevo', messageId: j.messageId };
  }
  const smtp = (await providerConfig(workspaceId, 'smtp'))?.url ?? config.SMTP_URL;
  if (smtp) {
    const t = nodemailer.createTransport(smtp, { connectionTimeout: 8000, socketTimeout: 15000 } as any);
    const info = await t.sendMail({ from: `${from.name} <${from.email}>`, to: m.to, subject: m.subject, html: m.html, text: m.text, headers: m.headers });
    return { provider: 'smtp', messageId: info.messageId };
  }
  console.info(`[email:sandbox] → ${m.to} « ${m.subject} »`);
  return { provider: 'sandbox', messageId: `sbx-${Date.now()}-${Math.random().toString(36).slice(2)}` };
}
