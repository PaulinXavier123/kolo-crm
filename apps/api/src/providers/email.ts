import nodemailer from 'nodemailer';
import { config } from '../lib/config.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';

export type EmailInput = { to: string; subject: string; html: string; text?: string; fromName?: string; fromEmail?: string; headers?: Record<string, string> };
export type SendResult = { provider: string; messageId: string };

// Moteur multi-fournisseurs : Brevo (API) → SMTP → bac à sable. Remplaçable sans toucher au reste du code.
export async function sendEmail(workspaceId: string, m: EmailInput): Promise<SendResult> {
  const bcfg = await providerConfig(workspaceId, 'brevo');
  const brevo = bcfg?.api_key ?? config.BREVO_API_KEY;
  const from = { name: m.fromName ?? 'Kolo Brand Studio', email: m.fromEmail ?? config.MAIL_FROM.match(/<(.+)>/)?.[1] ?? 'no-reply@kolobrandstudio.com' };
  if (brevo) {
    // Brevo refuse tout expéditeur non validé dans le compte : l'adresse validée configurée prime ;
    // l'adresse prévue par la campagne devient l'adresse de réponse.
    const sender = bcfg?.sender_email ? { name: m.fromName ?? bcfg.sender_name ?? from.name, email: bcfg.sender_email } : from;
    // Les réponses des prospects arrivent sur la boîte professionnelle de Kolo, même si l'expéditeur validé est une autre adresse.
    const wanted = m.fromEmail && !/no-?reply/i.test(m.fromEmail) ? m.fromEmail : config.CONTACT_EMAIL;
    const replyTo = wanted && wanted.toLowerCase() !== (bcfg?.sender_email ?? from.email).toLowerCase() ? { email: wanted } : undefined;
    const res = await fetchWithTimeout('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': brevo, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender, replyTo, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text, headers: m.headers }),
    });
    if (!res.ok) throw new Error(brevoError(res.status, (await res.text()).slice(0, 300)));
    const j = (await res.json()) as { messageId: string };
    return { provider: 'brevo', messageId: j.messageId };
  }
  const smtp = (await providerConfig(workspaceId, 'smtp'))?.url ?? config.SMTP_URL;
  if (smtp) {
    const t = nodemailer.createTransport(smtp, { connectionTimeout: 8000, socketTimeout: 15000 } as any);
    const info = await t.sendMail({ from: `${from.name} <${from.email}>`, replyTo: config.CONTACT_EMAIL || undefined, to: m.to, subject: m.subject, html: m.html, text: m.text, headers: m.headers });
    return { provider: 'smtp', messageId: info.messageId };
  }
  console.info(`[email:sandbox] → ${m.to} « ${m.subject} »`);
  return { provider: 'sandbox', messageId: `sbx-${Date.now()}-${Math.random().toString(36).slice(2)}` };
}

// Messages Brevo traduits en consignes compréhensibles.
export function brevoError(status: number, body: string): string {
  if (/unrecogni[sz]ed IP|IP address/i.test(body)) return 'Brevo bloque l\'adresse IP du serveur : dans Brevo, ouvrez Paramètres → Sécurité → IP autorisées et désactivez le blocage.';
  if (status === 401) return 'Clé API Brevo refusée : vérifiez qu\'elle a été copiée en entier (elle commence par xkeysib-).';
  if (/sender/i.test(body)) return 'Adresse d\'expéditeur non validée dans Brevo : ajoutez-la dans Brevo → Expéditeurs, domaines et IP dédiées → Expéditeurs, puis confirmez-la.';
  if (status === 403 || /not activated|suspended/i.test(body)) return 'Compte Brevo pas encore activé pour l\'envoi : terminez la validation du compte dans Brevo.';
  return `Brevo ${status} : ${body.slice(0, 200)}`;
}
