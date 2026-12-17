import { config } from '../lib/config.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';

// Aucune donnée de carte n'est stockée : le CRM ne crée que des liens de paiement chez un prestataire agréé.
export async function createPaymentLink(workspaceId: string, p: { provider: string; amount: number; currency: string; description: string; reference: string; customerEmail?: string }) {
  if (p.provider === 'stripe') {
    const key = (await providerConfig(workspaceId, 'stripe'))?.secret_key ?? config.STRIPE_SECRET_KEY;
    if (key) {
      const zeroDecimal = ['XOF', 'XAF', 'JPY'].includes(p.currency.toUpperCase());
      const body = new URLSearchParams({
        mode: 'payment', success_url: `${config.APP_URL}/paiement/merci`, cancel_url: `${config.APP_URL}/paiement/annule`, client_reference_id: p.reference,
        'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': p.currency.toLowerCase(),
        'line_items[0][price_data][unit_amount]': String(Math.round(zeroDecimal ? p.amount : p.amount * 100)),
        'line_items[0][price_data][product_data][name]': p.description, 'metadata[reference]': p.reference });
      if (p.customerEmail) body.set('customer_email', p.customerEmail);
      const res = await fetchWithTimeout('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded', 'idempotency-key': p.reference }, body });
      if (!res.ok) throw new Error(`Stripe ${res.status}`);
      const j = (await res.json()) as { id: string; url: string };
      return { providerRef: j.id, url: j.url, sandbox: false };
    }
  }
  if (p.provider === 'cinetpay') {
    const c = (await providerConfig(workspaceId, 'cinetpay')) ?? (config.CINETPAY_API_KEY ? { api_key: config.CINETPAY_API_KEY, site_id: config.CINETPAY_SITE_ID! } : null);
    if (c) {
      const res = await fetchWithTimeout('https://api-checkout.cinetpay.com/v2/payment', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ apikey: c.api_key, site_id: c.site_id, transaction_id: p.reference, amount: Math.round(p.amount), currency: p.currency, description: p.description,
          notify_url: `${config.API_PUBLIC_URL}/api/v1/hooks/cinetpay`, return_url: `${config.APP_URL}/paiement/merci`, channels: 'ALL' }) });
      const j = (await res.json()) as any;
      if (j.code !== '201') throw new Error(`CinetPay ${j.code} ${j.message}`);
      return { providerRef: p.reference, url: j.data.payment_url as string, sandbox: false };
    }
  }
  return { providerRef: p.reference, url: `${config.APP_URL}/paiement/sandbox?ref=${encodeURIComponent(p.reference)}`, sandbox: true };
}
