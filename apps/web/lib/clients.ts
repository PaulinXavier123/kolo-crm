// Libellés de l'Espace clients (valeurs stockées en base → texte affiché).
export const CLIENT_STATUS: Record<string, string> = { onboarding: 'Démarrage', active: 'Accompagnement en cours', paused: 'En pause', ended: 'Terminé' };
export const HEALTH: Record<string, string> = { good: 'Tout va bien', watch: 'À surveiller', risk: 'À risque' };
export const PHASES: { key: string; label: string; text: string }[] = [
  { key: 'diagnostic', label: '1. Diagnostic', text: 'Besoins, accès, situation actuelle' },
  { key: 'strategie', label: '2. Stratégie', text: 'Approche validée avec le client' },
  { key: 'production', label: '3. Production', text: 'Contenus, visuels, campagnes, site' },
  { key: 'mesure', label: '4. Mesure', text: 'Résultats, reporting, recommandations' },
  { key: 'fidelisation', label: '5. Fidélisation', text: 'Suivi, optimisation, montée en gamme' },
];
export const PHASE_LABEL = Object.fromEntries(PHASES.map((p) => [p.key, p.label]));
export const DL_STATUS: Record<string, string> = { a_faire: 'À faire', en_cours: 'En cours', a_valider: 'À valider par le client', valide: 'Validé', publie: 'Publié', annule: 'Annulé' };
export const DL_KIND: Record<string, string> = { reunion: 'Réunion', acces: 'Accès', strategie: 'Stratégie', publication: 'Publication', visuel: 'Visuel', video: 'Vidéo', campagne: 'Campagne', site: 'Site', document: 'Document', rapport: 'Rapport', autre: 'Autre' };
export const PLATFORM: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', linkedin: 'LinkedIn', youtube: 'YouTube', x: 'X', site: 'Site web', google_business: 'Fiche Google', whatsapp: 'WhatsApp Business', meta_ads: 'Compte publicitaire Meta', google_ads: 'Google Ads', tiktok_ads: 'TikTok Ads', autre: 'Autre' };
export const ACCESS: Record<string, string> = { a_demander: 'À demander', demande: 'Demandé', accorde: 'Accordé', retire: 'Retiré', sans_objet: 'Sans objet' };
export const AD_PLATFORM: Record<string, string> = { meta: 'Meta (Facebook, Instagram)', google: 'Google', tiktok: 'TikTok', linkedin: 'LinkedIn', autre: 'Autre' };
export const AD_STATUS: Record<string, string> = { preparation: 'En préparation', active: 'Active', paused: 'En pause', ended: 'Terminée' };
export const LEAD_SOURCE: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', whatsapp: 'WhatsApp', site: 'Site web', google: 'Google', tiktok: 'TikTok', linkedin: 'LinkedIn', telephone: 'Téléphone', recommandation: 'Recommandation', salon: 'Salon, événement', autre: 'Autre' };
export const LEAD_STATUS: Record<string, string> = { nouveau: 'Nouveau', contacte: 'Contacté', qualifie: 'Qualifié', converti: 'Converti en vente', perdu: 'Perdu' };
export const REPORT_STATUS: Record<string, string> = { brouillon: 'Brouillon', valide: 'Validé', envoye: 'Envoyé' };
export const d10 = (d: unknown) => (d ? String(d).slice(0, 10) : '');
export const frDay = (d: unknown) => (d ? new Date(`${d10(d)}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
export const fcfa = (n: unknown) => `${Math.round(Number(n ?? 0)).toLocaleString('fr-FR')} FCFA`;
export const today = () => new Date().toISOString().slice(0, 10);
