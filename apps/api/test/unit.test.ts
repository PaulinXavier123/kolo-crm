// Tests unitaires des fonctions métier pures (aucune base ni réseau requis).
import { describe, it, expect } from 'vitest';
import { computeQuote } from '../src/modules/quote-math.js';
import { buildSegmentWhere } from '../src/modules/segment-sql.js';
import { parseCsv, toCsv } from '../src/modules/csv.js';
import { renderBlocks, sanitizeHtml, safeCss, personalize } from '../src/modules/render.js';
import { encrypt, decrypt, totp, verifyTotp, newTotpSecret, passwordPolicy, hmac, safeEqual } from '../src/lib/crypto.js';
import { can } from '../src/lib/permissions.js';

describe('Devis', () => {
  it('calcule remises de ligne, remise globale et taxes au prorata', () => {
    const r = computeQuote([
      { label: 'Identité de marque', quantity: 1, unit_price: 1_000_000, tax_pct: 18 },
      { label: 'Atelier', quantity: 2, unit_price: 250_000, discount_pct: 10, tax_pct: 18 },
    ], 100_000);
    expect(r.subtotal).toBe(1_500_000);
    expect(r.discountTotal).toBe(150_000);
    expect(r.taxTotal).toBe(243_000);
    expect(r.total).toBe(1_593_000);
  });
  it('borne les valeurs négatives ou excessives', () => {
    const r = computeQuote([{ label: 'x', quantity: -3, unit_price: 100, discount_pct: 500 }], 99_999);
    expect(r.total).toBe(0);
  });
});

describe('Segments', () => {
  it('paramètre toutes les valeurs (pas d’injection SQL)', () => {
    const params: unknown[] = [];
    const sql = buildSegmentWhere({ op: 'and', rules: [{ field: 'city', operator: 'eq', value: "Abidjan'; drop table contacts;--" }, { op: 'or', not: true, rules: [{ field: 'email', operator: 'empty' }] }] }, params);
    expect(sql).not.toContain('drop table');
    expect(params).toEqual(["Abidjan'; drop table contacts;--"]);
    expect(sql).toContain('(not (');
  });
  it('refuse un champ inconnu et un attribut mal formé', () => {
    expect(() => buildSegmentWhere({ op: 'and', rules: [{ field: 'password_hash', operator: 'eq', value: 'x' }] }, [])).toThrow();
    expect(() => buildSegmentWhere({ op: 'and', rules: [{ field: 'attributes.a)--', operator: 'eq', value: 'x' }] }, [])).toThrow();
  });
});

describe('CSV', () => {
  it('lit le point-virgule, les guillemets et le BOM', () => {
    const rows = parseCsv('\uFEFFprenom;nom;note\nAwa;"Traoré; fils";"dit ""ok"""\n');
    expect(rows).toEqual([{ prenom: 'Awa', nom: 'Traoré; fils', note: 'dit "ok"' }]);
  });
  it('neutralise l’injection de formules Excel', () => {
    expect(toCsv([{ a: '=HYPERLINK("x")' }])).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('Rendu e-mail', () => {
  it('échappe les variables et retire les scripts', () => {
    expect(personalize('Bonjour {{contact.first_name|ami}}', { contact: { first_name: '<b>' } })).toBe('Bonjour &lt;b&gt;');
    expect(sanitizeHtml('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:x">l</a>')).toBe('<p>a</p><a href="#">l</a>');
  });
  it('filtre le CSS et applique le contenu conditionnel', () => {
    expect(safeCss('color:red;position:fixed;background:url(x)')).toBe('color:red');
    const html = renderBlocks([{ type: 'text', text: 'VIP', condition: { field: 'contact.status', equals: 'client' } }], { contact: { status: 'prospect' } });
    expect(html).toBe('');
  });
});

describe('Cryptographie', () => {
  it('chiffre et déchiffre (AES-256-GCM), détecte l’altération', () => {
    const blob = encrypt('secret-api');
    expect(decrypt(blob)).toBe('secret-api');
    const parts = blob.split(':'); parts[3] = Buffer.from('autre').toString('base64');
    expect(() => decrypt(parts.join(':'))).toThrow();
  });
  it('TOTP conforme RFC 6238 (vecteur de test)', () => {
    // Secret RFC « 12345678901234567890 » en base32, t = 59 s → 287082
    expect(totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59_000)).toBe('287082');
    const s = newTotpSecret();
    expect(verifyTotp(s, totp(s))).toBe(true);
    expect(verifyTotp(s, '000000') && totp(s) !== '000000').toBe(false);
  });
  it('politique de mot de passe, HMAC et comparaison à temps constant', () => {
    expect(passwordPolicy('court')).not.toBeNull();
    expect(passwordPolicy('KoloDemo2026!')).toBeNull();
    expect(safeEqual(hmac('k', 'p'), hmac('k', 'p'))).toBe(true);
    expect(safeEqual(hmac('k', 'p'), hmac('k', 'q'))).toBe(false);
  });
});

describe('Permissions', () => {
  it('RBAC module:action et joker propriétaire', () => {
    expect(can(['*'], 'admin', 'delete')).toBe(true);
    expect(can(['crm:read'], 'crm', 'read')).toBe(true);
    expect(can(['crm:read'], 'crm', 'delete')).toBe(false);
  });
});
