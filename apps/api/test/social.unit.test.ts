import { describe, it, expect } from 'vitest';
import { abidjan, matchesBrand, parseNetworks, problem, socialText, textLength } from '../src/modules/social.js';
import { blockedReason, bufferMetadata } from '../src/providers/social.js';

const post = { caption: 'Bonjour', page: 'audit-offert', audit: true, images: [{}], images_expected: 1 };

describe('publication du calendrier éditorial', () => {
  it('lit les dates et heures d’Abidjan (UTC)', () => {
    expect(abidjan('02/01/2027', '18h30').toISOString()).toBe('2027-01-02T18:30:00.000Z');
    expect(abidjan('01/01/2027', '10h00').toISOString()).toBe('2027-01-01T10:00:00.000Z');
    expect(() => abidjan('2027-01-02', '18h30')).toThrow();
  });
  it('reconnaît les réseaux prévus', () => {
    expect(parseNetworks('Instagram, Facebook, LinkedIn, TikTok (mode photo)')).toEqual(['facebook', 'instagram', 'linkedin', 'tiktok']);
    expect(parseNetworks('Instagram, Facebook')).toEqual(['facebook', 'instagram']);
  });
  it('met le lien là où il est cliquable, « lien en bio » ailleurs', () => {
    expect(socialText(post, 'linkedin')).toMatch(/wa\.me.*LinkedIn[\s\S]*utm_source=linkedin/);
    expect(socialText(post, 'instagram')).toBe('Bonjour\n\nLien en bio.');
    expect(textLength('a\nb', 'instagram')).toBe(4);
  });
  it('bloque une publication incomplète', () => {
    expect(problem(post, 'instagram', true)).toBeNull();
    expect(problem(post, 'instagram', false)).toMatch(/pas encore relié/);
    expect(problem({ ...post, images_expected: 5 }, 'instagram', true)).toMatch(/incomplet/);
    expect(problem({ ...post, caption: 'x'.repeat(2300) }, 'instagram', true)).toMatch(/trop long/);
  });
  it('refuse les comptes personnels', () => {
    expect(blockedReason('linkedin', 'profile')).toMatch(/personnel/);
    expect(blockedReason('instagram', 'profile')).toMatch(/personnel/);
    expect(blockedReason('facebook', 'group')).toBeTruthy();
    expect(blockedReason('linkedin', 'page')).toBeNull();
    expect(blockedReason('instagram', 'business', { isDisconnected: true })).toMatch(/déconnecté/);
  });
  it('signale un compte qui ne porte pas le nom de l’entreprise', () => {
    expect(matchesBrand('Kolo Brand Studio', { name: 'Kolo Brand', handle: null, url: null })).toBe(true);
    expect(matchesBrand('Kolo Brand Studio', { name: 'Jean Dupont', handle: 'jean.d', url: null })).toBe(false);
  });
  it('limite le titre TikTok à 90 caractères', () => {
    expect((bufferMetadata('tiktok', 'x'.repeat(200)) as any).tiktok.title.length).toBe(90);
  });
});
