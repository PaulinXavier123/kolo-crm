export type QuoteItem = { label: string; quantity: number; unit_price: number; discount_pct?: number; tax_pct?: number };
const r2 = (n: number) => Math.round(n * 100) / 100;

// Calcul des devis : remise par ligne, remise globale (avant taxes), taxes configurables par ligne (TVA CI 18 % par défaut côté interface).
export function computeQuote(items: QuoteItem[], globalDiscount = 0) {
  if (!Array.isArray(items)) throw new Error('items doit être un tableau');
  let subtotal = 0, discountTotal = 0;
  const lines = items.map((i) => {
    const qty = Math.max(0, Number(i.quantity) || 0), price = Math.max(0, Number(i.unit_price) || 0);
    const gross = qty * price; const disc = gross * Math.min(100, Math.max(0, Number(i.discount_pct) || 0)) / 100;
    subtotal += gross; discountTotal += disc;
    return { label: String(i.label ?? '').slice(0, 300), quantity: qty, unit_price: price, discount_pct: Number(i.discount_pct) || 0, tax_pct: Number(i.tax_pct) || 0, net: r2(gross - disc) };
  });
  const netSum = lines.reduce((s, l) => s + l.net, 0);
  const g = Math.min(Math.max(0, globalDiscount), netSum);
  // La remise globale est répartie au prorata pour calculer correctement les taxes de chaque ligne.
  const taxTotal = lines.reduce((s, l) => s + (netSum ? (l.net - (g * l.net) / netSum) : 0) * l.tax_pct / 100, 0);
  discountTotal += g;
  return { items: lines, subtotal: r2(subtotal), discountTotal: r2(discountTotal), taxTotal: r2(taxTotal), total: r2(subtotal - discountTotal + taxTotal) };
}
