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
        mode: 'payment', success_url: `${config.APP_URL}/paiement/merci/`, cancel_url: `${config.APP_URL}/paiement/annule/`, client_reference_id: p.reference,
        'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': p.currency.toLowerCase(),
        'line_items[0][price_data][unit_amount]': String(Math.round(zeroDecimal ? p.amount : p.amount * 100)),
        'line_items[0][price_data][product_data][name]': p.description, 'metadata[reference]': p.reference });
      if (p.customerEmail) body.set('customer_email', p.customerEmail);
      const res = await fetchWithTimeout('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded', 'idempotency-key': p.reference }, body });
      if (!res.ok) throw new Error(`Stripe ${res.status} : ${(await res.text()).slice(0, 160)}`);
      const j = (await res.json()) as { id: string; url: string };
      return { providerRef: j.id, url: j.url, sandbox: false };
    }
  }
  if (p.provider === 'cinetpay') {
    const c = (await providerConfig(workspaceId, 'cinetpay')) ?? (config.CINETPAY_API_KEY ? { api_key: config.CINETPAY_API_KEY, site_id: config.CINETPAY_SITE_ID! } : null);
    if (c) {
      const res = await fetchWithTimeout('https://api-checkout.cinetpay.com/v2/payment', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ apikey: c.api_key, site_id: c.site_id, transaction_id: p.reference, amount: Math.round(p.amount), currency: p.currency, description: p.description,
          notify_url: `${config.API_PUBLIC_URL}/api/v1/hooks/cinetpay`, return_url: `${config.APP_URL}/paiement/merci/`, channels: 'ALL' }) });
      const j = (await res.json()) as any;
      if (j.code !== '201') throw new Error(`CinetPay ${j.code} ${j.message}`);
      return { providerRef: p.reference, url: j.data.payment_url as string, sandbox: false };
    }
  }
  if (p.provider === 'paypal') {
    const c = await providerConfig(workspaceId, 'paypal');
    if (c?.client_id && c?.client_secret) {
      const { base, token } = await paypalAuth(c);
      // PayPal n'accepte pas le franc CFA : le montant doit être exprimé dans une devise acceptée (EUR, USD…).
      if (['XOF', 'XAF'].includes(p.currency.toUpperCase())) throw new Error('PayPal n\'accepte pas le franc CFA : créez le lien en EUR ou en USD.');
      const res = await fetchWithTimeout(`${base}/v2/checkout/orders`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'paypal-request-id': p.reference },
        body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [{ reference_id: p.reference, description: p.description.slice(0, 127), amount: { currency_code: p.currency.toUpperCase(), value: p.amount.toFixed(2) } }],
          payment_source: { paypal: { experience_context: { brand_name: 'Kolo Brand Studio', locale: 'fr-FR', user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING',
            return_url: `${config.API_PUBLIC_URL}/api/v1/hooks/paypal/return`, cancel_url: `${config.APP_URL}/paiement/annule/` } } } }) });
      if (!res.ok) throw new Error(`PayPal ${res.status} : ${(await res.text()).slice(0, 160)}`);
      const j = (await res.json()) as any;
      const url = (j.links ?? []).find((l: any) => l.rel === 'payer-action' || l.rel === 'approve')?.href;
      if (!url) throw new Error('PayPal : lien de paiement absent de la réponse');
      return { providerRef: j.id as string, url: url as string, sandbox: false };
    }
  }
  return { providerRef: p.reference, url: `${config.APP_URL}/paiement/test/?ref=${encodeURIComponent(p.reference)}`, sandbox: true };
}

async function paypalAuth(c: Record<string, string>) {
  const base = c.mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  const res = await fetchWithTimeout(`${base}/v1/oauth2/token`, { method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(`${c.client_id}:${c.client_secret}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' });
  if (!res.ok) throw new Error(res.status === 401 ? 'Identifiants PayPal refusés : vérifiez le Client ID, le secret et le mode (sandbox ou live).' : `PayPal OAuth ${res.status}`);
  return { base, token: ((await res.json()) as any).access_token as string };
}

/** Vérifie les identifiants PayPal (bouton Tester). */
export async function paypalCheck(workspaceId: string) {
  const c = await providerConfig(workspaceId, 'paypal'); if (!c?.client_id) throw new Error('PayPal n\'est pas configuré.');
  await paypalAuth(c);
}

/** Capture d'une commande PayPal approuvée par le client ; renvoie vrai si l'argent est encaissé. */
export async function paypalCapture(workspaceId: string, orderId: string): Promise<boolean> {
  const c = await providerConfig(workspaceId, 'paypal'); if (!c) throw new Error('PayPal non configuré');
  const { base, token } = await paypalAuth(c);
  const res = await fetchWithTimeout(`${base}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'paypal-request-id': `cap-${orderId}` } });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok && j?.details?.[0]?.issue !== 'ORDER_ALREADY_CAPTURED') throw new Error(`PayPal capture ${res.status}`);
  return res.ok ? j.status === 'COMPLETED' : true;
}
