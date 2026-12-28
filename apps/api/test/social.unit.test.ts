import { describe, it, expect, vi } from 'vitest';
import { abidjan, matchesBrand, parseNetworks, problem, socialText, textLength } from '../src/modules/social.js';
import { blockedReason, bufferMetadata, sendSocial } from '../src/providers/social.js';
vi.mock('../src/providers/settings.js', async (orig) => ({ ...(await orig<any>()), providerConfig: async () => ({ api_key: 'cle-de-test' }) }));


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

describe('vidéos', () => {
  const compte = (network: 'instagram' | 'facebook' | 'linkedin', route: 'buffer' | 'facebook_page' = 'buffer') => ({ route, network, externalId: 'c1', orgId: 'o1', name: 'Kolo Brand Studio', handle: null, url: null, avatar: null, blocked: null });
  const video = { name: 'video.mp4', mime: 'video/mp4', data: Buffer.from('0000ftypisom') };
  const envoyer = async (network: 'instagram' | 'facebook' | 'linkedin') => {
    const vus: { url: string; init: any }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      vus.push({ url: String(url), init });
      if (String(url).endsWith('/uploads')) return Response.json({ id: 'v1', type: 'video', status: 'ready' });
      const { query } = JSON.parse(init.body);
      return Response.json({ data: query.includes('createPost') ? { createPost: { post: { id: 'p1', status: 'sending', externalLink: null } } } : { channel: { id: 'c1', service: network, type: network === 'instagram' ? 'business' : 'page' } } });
    });
    try { const r = await sendSocial('ws', compte(network), 'Le naming', 'Texte', [video], null, async () => {}); return { r, vus, input: JSON.parse(vus.at(-1)!.init.body).variables.input }; } finally { vi.unstubAllGlobals(); }
  };
  it('envoie la vidéo à Buffer, en Reel sur Instagram et Facebook', async () => {
    const ig = await envoyer('instagram');
    expect(ig.r).toMatchObject({ status: 'processing', externalId: 'p1' });
    expect(Buffer.from(ig.vus[1].init.headers['upload-metadata'].split(/[ ,]/)[1], 'base64').toString()).toBe('video.mp4');
    expect(ig.input).toMatchObject({ channelId: 'c1', mode: 'shareNow', assets: [{ video: { id: 'v1' } }], metadata: { instagram: { type: 'reel', shouldShareToFeed: true } } });
    expect((await envoyer('facebook')).input.metadata).toEqual({ facebook: { type: 'reel' } });
    const li = await envoyer('linkedin'); expect(li.input.metadata).toBeUndefined(); expect(li.input.assets).toEqual([{ video: { id: 'v1' } }]);
  });
  it('garde les images en publication classique', () => {
    expect(bufferMetadata('instagram', 'x')).toEqual({ instagram: { type: 'post', shouldShareToFeed: true } });
    expect(bufferMetadata('facebook', 'x')).toEqual({ facebook: { type: 'post' } });
  });
  it('refuse une vidéo hors de Buffer ou mêlée à des images', async () => {
    await expect(sendSocial('ws', compte('facebook', 'facebook_page'), 't', 'x', [video], null, async () => {})).rejects.toThrow(/Buffer/);
    await expect(sendSocial('ws', compte('instagram'), 't', 'x', [video, video], null, async () => {})).rejects.toThrow(/seule/);
  });
});
