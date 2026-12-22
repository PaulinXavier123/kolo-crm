// Kit d'automatisation Kolo Brand Studio : listes, formulaires, landing pages, modèles d'e-mails, scénarios,
// campagnes de promotion programmées, segments, page de réservation et coupon.
// Génère un script SQL idempotent (relançable sans doublon) : node scripts/kit-automatisations.mjs > sql/kit-automatisations.sql
// Il s'applique à la première organisation et à son premier utilisateur (l'administrateur).

const APP = process.env.KIT_APP_URL ?? 'https://paulinxavier123.github.io/kolo-crm';
const URL = {
  app: APP, audit: `${APP}/p/audit-offert/`, offres: `${APP}/p/nos-offres/`, lettre: `${APP}/p/le-regard-strategique/`,
  rdv: `${APP}/reserver/audit-kolo/`, wa: 'https://wa.me/2250749623233', site: 'https://kolobrandstudio.com/',
};
const WA_TXT = 'Vous préférez WhatsApp ? Écrivez-nous au +225 07 49 62 32 33.';
// Photos (banque Unsplash, licence libre) : à remplacer par les photos de Kolo dès qu'elles sont disponibles.
const ANNIV_COUPON = { prefix: 'KOLOANNIV', kind: 'percent', value: 10, days: 30 };
const photo = (id, fmt = 'jpg') => `https://images.unsplash.com/photo-${id}?w=1120&fm=${fmt}&q=70`;
const P = { atelier: '1552664730-d307ca884978', equipe: '1522202176988-66273c2fd55f', reunion: '1542744173-8e7e53415bb0', dirigeante: '1573497019940-1c28c88b4f3e', echange: '1556761175-5973dc0f32e7', collegues: '1600880292203-757bb62b4baf' };

import { readFileSync } from 'node:fs';
const URL_ = globalThis.URL;

// ——— Blocs d'e-mail ———
const hello = { type: 'heading', text: 'Bonjour {{contact.first_name|à vous}},' };
const sign = [{ type: 'divider' }, { type: 'text', text: 'L’équipe Kolo Brand Studio\nVotre marque, visible et rentable.\nxavier.kadjo@kolobrandstudio.com · kolobrandstudio.com' }];
const img = (k, alt) => ({ type: 'image', url: photo(P[k]), alt });
const btn = (label, href) => ({ type: 'button', label, href });
// Bouton vert #0D6B4E : réservé à l’action principale de conversion (la demande d’audit gratuit), selon le brand book.
const btnA = (label, href) => ({ type: 'button', label, href, audit: true });
const txt = (text) => ({ type: 'text', text });

const TEMPLATES = [
  { name: 'Audit — demande reçue', category: 'Transactionnel', transactional: true, subject: 'Votre demande d’audit gratuit est bien reçue', blocks: [hello,
    txt('Merci. Votre demande d’audit gratuit est bien arrivée chez Kolo Brand Studio. Chaque mois, cet audit est réservé aux 10 premières entreprises inscrites : les places sont attribuées dans l’ordre d’arrivée.'),
    img('atelier', 'Atelier de stratégie de marque chez Kolo Brand Studio'),
    txt('Comment se passe l’audit :\n1. Vous nous envoyez le lien de votre page Facebook, Instagram ou de votre site.\n2. Nous analysons votre présence en ligne : message, visuels, régularité, moyens de contact.\n3. Nous vous présentons vos priorités lors d’un échange de 30 minutes, en visio, sur WhatsApp ou à Abidjan.\nSans engagement.'),
    btnA('Choisir mon créneau', URL.rdv), txt(WA_TXT), ...sign] },
  { name: 'Audit — choisissez votre créneau (J+2)', category: 'Prospection', subject: '{{contact.first_name|Votre audit}} : il reste à choisir votre créneau', blocks: [hello,
    txt('Vous avez demandé votre audit gratuit. Il reste une étape : choisir le moment de l’échange (30 minutes).'),
    txt('Pour que l’échange vous soit utile, préparez :\n• le lien de votre site ou de vos pages (Facebook, Instagram, LinkedIn) ;\n• votre logo et un ou deux supports que vous utilisez déjà ;\n• la question qui vous bloque aujourd’hui.'),
    img('equipe', 'Équipe au travail sur une stratégie de marque'), btnA('Je réserve mon créneau', URL.rdv), txt(WA_TXT), ...sign] },
  { name: 'Audit — dernières places du mois (J+5)', category: 'Prospection', subject: 'Votre audit gratuit du mois vous attend toujours', blocks: [hello,
    txt('Votre audit gratuit n’est pas encore planifié. Les 10 places du mois sont attribuées dans l’ordre des réservations ; après, la prochaine session ouvre le mois suivant.'),
    txt('Ce que nous regardons en 30 minutes : un message difficile à comprendre, une image qui change d’un support à l’autre, des moyens de contact peu visibles. Vous repartez avec ce qu’il faut corriger en premier.'),
    img('echange', 'Échange de conseil en stratégie de marque'), btnA('Je réserve mon audit', URL.rdv),
    txt('Ce n’est pas le bon moment ? Répondez à cet e-mail pour nous le dire.'), ...sign] },
  { name: 'Rendez-vous — confirmation', category: 'Transactionnel', transactional: true, subject: 'Votre rendez-vous avec Kolo Brand Studio est confirmé', blocks: [hello,
    txt('Votre rendez-vous « {{event.title|Audit de marque}} » est confirmé pour le {{event.startLabel|créneau choisi}} (heure d’Abidjan).'),
    txt('Pour préparer l’échange :\n• le lien de votre site ou de vos réseaux sociaux ;\n• votre logo et vos supports actuels ;\n• vos objectifs pour les 6 prochains mois.'),
    img('reunion', 'Rendez-vous de conseil'), txt('Un empêchement ? Prévenez-nous sur WhatsApp : nous trouverons un autre créneau.'), btn('Nous écrire sur WhatsApp', URL.wa), ...sign] },
  { name: 'Lettre — bienvenue et 7 erreurs de marque', category: 'Lettre', subject: 'Bienvenue : les 7 erreurs de marque qui coûtent des clients', blocks: [hello,
    txt('Bienvenue dans Le Regard Stratégique, la lettre de Kolo Brand Studio. Une fois par mois : une analyse, une méthode et un cas concret pour rendre votre marque claire, visible et rentable.'),
    txt('Notre conviction tient en deux phrases : une marque claire attire. Une marque suivie vend.'),
    txt('Voici les 7 erreurs que nous rencontrons le plus souvent :\n1. Vouloir parler à tout le monde : un message pour tous ne convainc personne.\n2. Changer de style à chaque publication : sans cohérence, on ne vous reconnaît pas.\n3. Confondre logo et marque : la marque, c’est la promesse que vos clients retiennent.\n4. Publier sans objectif : chaque contenu doit mener vers une offre ou une prise de contact.\n5. Laisser les avis et commentaires sans réponse : la réputation se construit aussi dans les réponses.\n6. Répondre tard sur WhatsApp : un prospect qui attend finit souvent par aller voir ailleurs.\n7. Ne rien mesurer : sans chiffres, impossible de savoir ce qui rapporte.'),
    img('collegues', 'Équipe qui travaille sur sa marque'), txt('Laquelle vous concerne le plus ? Répondez à cet e-mail : nous lisons toutes les réponses.'),
    btn('Voir nos accompagnements', URL.offres), ...sign] },
  { name: 'Lettre — positionnement en 3 questions (J+3)', category: 'Lettre', subject: 'Votre positionnement tient-il en une phrase ?', blocks: [hello,
    txt('Un positionnement clair se résume en une phrase. Pour l’écrire, répondez à trois questions :'),
    txt('1. Pour qui ? Le client que vous servez le mieux, décrit précisément.\n2. Quel problème résolvez-vous mieux que les autres ?\n3. Pourquoi vous croire ? Une preuve vérifiable : une référence client, un résultat mesuré et daté, une expérience.'),
    txt('Exemple : « Nous aidons les restaurants d’Abidjan à remplir leur salle en semaine, avec des contenus réguliers et des réservations par WhatsApp. » Pour qui, quel problème, comment : tout y est.'),
    img('dirigeante', 'Dirigeante qui définit le positionnement de sa marque'), txt('Une des trois réponses vous pose problème ? C’est précisément ce que nous regardons pendant l’audit gratuit.'),
    btnA('Je demande mon audit gratuit', URL.audit), ...sign] },
  { name: 'Lettre — votre audit offert (J+7)', category: 'Lettre', subject: '30 minutes pour savoir quoi corriger en premier sur votre marque', blocks: [hello,
    txt('Depuis une semaine, vous recevez nos méthodes. Passons à votre cas : chaque mois, l’audit gratuit de la présence en ligne est réservé aux 10 premières entreprises inscrites.'),
    txt('Vous nous envoyez le lien de votre page ou de votre site, nous l’analysons, puis en 30 minutes nous vous présentons :\n• ce que votre page dit aujourd’hui de votre marque ;\n• ce qui freine les prises de contact ;\n• vos priorités, dans l’ordre.\nSans engagement.'),
    img('atelier', 'Audit de marque en atelier'), btnA('Je réserve mon audit gratuit', URL.rdv), txt(WA_TXT), ...sign] },
  { name: 'Devis — demande reçue', category: 'Transactionnel', transactional: true, subject: 'Votre demande de devis est bien reçue', blocks: [hello,
    txt('Merci pour votre demande. Un membre de l’équipe Kolo Brand Studio vous recontacte sous 24 heures ouvrées pour préciser votre besoin.'),
    txt('Pour vous proposer un devis juste, nous parlerons de :\n• vos objectifs et votre calendrier ;\n• ce qui existe déjà (logo, site, réseaux) ;\n• votre budget et vos priorités.\nLe périmètre et les montants sont ensuite confirmés par écrit dans la proposition commerciale.'),
    img('reunion', 'Préparation d’une proposition'), btn('Nous écrire sur WhatsApp', URL.wa), ...sign] },
  { name: 'Client — bienvenue chez Kolo', category: 'Fidélisation', transactional: true, subject: 'Bienvenue chez Kolo Brand Studio : les prochaines étapes', blocks: [hello,
    txt('Merci pour votre confiance. Voici comment nous allons avancer ensemble :'),
    txt('1. Réunion de lancement : objectifs, calendrier, interlocuteurs et indicateurs suivis.\n2. Collecte de vos éléments : logo, textes, photos, accès utiles.\n3. Propositions, puis validation par vous à chaque étape clé.\n4. Production, puis un point de suivi pour présenter les résultats, avec leur source et la période mesurée.'),
    txt('Vous faites aussi partie du Club Partenaires Kolo : 1 point pour 1 000 FCFA payés et des points d’ancienneté, à échanger contre des services pour votre marque. Le détail : ' + `${APP}/p/club-kolo/`),
    img('dirigeante', 'Accompagnement client chez Kolo Brand Studio'), txt('Une question à tout moment ? Écrivez-nous sur WhatsApp au +225 07 49 62 32 33.'), btn('Nous écrire sur WhatsApp', URL.wa), ...sign] },
  { name: 'Client — votre avis (J+30)', category: 'Fidélisation', subject: 'Votre avis en 2 minutes', blocks: [hello,
    txt('Cela fait un mois que nous travaillons ensemble. Votre avis nous aide à mieux vous accompagner.'),
    txt('En 2 minutes : une note sur 10, ce que Kolo vous a apporté et ce que nous pouvons améliorer. Vous gagnez 100 points Contributeurs.\nNous ne publions rien sans votre accord écrit.'),
    img('collegues', 'Équipe Kolo à l’écoute de ses clients'), btn('Donner mon avis', `${APP}/p/votre-avis/`), txt('Vous préférez répondre directement ? Répondez à cet e-mail.'), ...sign] },
  { name: 'Client — recommandation (J+60)', category: 'Fidélisation', subject: 'Une entreprise de votre entourage veut être plus visible ?', blocks: [hello,
    txt('Si une entreprise de votre entourage veut une marque plus claire et plus visible, présentez-nous : elle passera en priorité pour l’audit gratuit du mois.'),
    txt('Programme Ambassadeurs : 50 points par entreprise recommandée, puis 300 points si elle signe un accompagnement. Les points s’échangent contre l’audit digital complet ou des remises sur vos factures.'),
    img('echange', 'Mise en relation entre entrepreneurs'), btn('Recommander une entreprise', `${APP}/p/recommander/`), txt('Merci pour votre confiance.'), ...sign] },
  { name: 'Client — et maintenant ? (J+120)', category: 'Fidélisation', subject: 'Quelle est la prochaine étape pour votre marque ?', blocks: [hello,
    txt('Votre marque a franchi une étape. Voici ce qui peut venir ensuite, selon vos objectifs :\n• une campagne pour lancer un produit ou un service ;\n• un accompagnement mensuel de vos réseaux sociaux ;\n• un site vitrine qui transforme les visites en demandes de devis.'),
    img('equipe', 'Équipe au travail sur une campagne'), btn('Voir nos accompagnements', URL.offres), txt('Vous préférez en parler ? Répondez à cet e-mail pour planifier un point de 20 minutes.'), ...sign] },
  { name: 'Reprise de contact (opportunité perdue, J+60)', category: 'Prospection', subject: 'Où en est votre projet de marque ?', blocks: [hello,
    txt('Il y a deux mois, le moment n’était pas le bon pour avancer ensemble. Les priorités changent : où en est votre projet aujourd’hui ?'),
    txt('Si le sujet revient, nous pouvons recommencer simplement : un audit gratuit de votre présence en ligne, pour savoir quoi corriger en premier.'),
    img('reunion', 'Reprise de contact autour d’un projet de marque'), btnA('Réserver mon audit gratuit', URL.rdv), ...sign] },
  { name: 'Paiement reçu — merci', category: 'Transactionnel', transactional: true, subject: 'Paiement bien reçu, merci', blocks: [hello,
    txt('Nous confirmons la réception de votre paiement. Merci pour votre confiance.'),
    txt('Votre projet continue : votre interlocuteur Kolo vous informe des prochaines étapes.'), img('collegues', 'Équipe Kolo Brand Studio'), txt(WA_TXT), ...sign] },
  { name: 'Panier abandonné — rappel', category: 'E-commerce', subject: 'Votre commande vous attend', blocks: [hello,
    txt('Vous avez commencé une commande sans la finaliser. Un problème de paiement ou une question ? Un conseiller peut vous aider sur WhatsApp.'),
    img('echange', 'Conseiller disponible pour vous aider'), btn('Finaliser avec un conseiller', URL.wa), ...sign] },
  { name: 'Anniversaire — code -10 %', category: 'Fidélisation', subject: 'Joyeux anniversaire {{contact.first_name|}}', blocks: [hello,
    txt('Toute l’équipe Kolo Brand Studio vous souhaite un joyeux anniversaire.'),
    txt('Pour l’occasion, voici votre code personnel : {{event.coupon.code|KOLOANNIV}}. Il vous donne 10 % de réduction sur votre prochain accompagnement Kolo, jusqu’au {{event.coupon.expires|30 jours à compter d’aujourd’hui}}.'),
    txt('Pour l’utiliser, indiquez ce code au moment de votre demande de devis ou sur WhatsApp. Il est valable une fois, sur une prestation signée avant sa date de fin.'),
    img('collegues', 'L’équipe Kolo vous souhaite un joyeux anniversaire'), btn('Utiliser mon code', URL.wa), ...sign] },
  { name: 'Ticket — accusé de réception', category: 'Transactionnel', transactional: true, subject: 'Votre demande n° {{event.tickets.number|}} est bien reçue', blocks: [hello,
    txt('Votre demande « {{event.tickets.subject|}} » est enregistrée sous le numéro {{event.tickets.number|}}. Nous vous répondons sous 24 heures ouvrées.'),
    img('collegues', 'Service client Kolo Brand Studio'), txt(WA_TXT), ...sign] },
];

// ——— Listes, formulaires, pages ———
const LISTS = [
  ['Newsletter — Le Regard Stratégique', 'Abonnés à la lettre mensuelle (consentement donné sur la page d’inscription).'],
  ['Demandes d’audit', 'Entreprises ayant demandé l’audit de marque offert.'],
  ['Clients Kolo', 'Clients ayant signé au moins un accompagnement.'],
];
const NEEDS = ['Clarifier mon positionnement', 'Créer ou refaire mon identité visuelle', 'Développer mes réseaux sociaux', 'Lancer un produit ou une campagne', 'Créer mon site web', 'Autre besoin'];
const FORMS = [
  { name: 'Demande d’audit offert', slug: 'demande-audit', list: 'Demandes d’audit', consent: 'J’accepte d’être recontacté(e) par Kolo Brand Studio au sujet de mon audit.', success: 'Merci ! Votre demande d’audit est bien reçue : vous recevez un e-mail de confirmation dans quelques minutes.',
    fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'phone', label: 'Téléphone' }, { key: 'company', label: 'Entreprise' }, { key: 'need', label: 'Votre besoin' }] },
  { name: 'Demande de devis', slug: 'demande-devis', list: null, consent: 'J’accepte d’être recontacté(e) par Kolo Brand Studio au sujet de ma demande.', success: 'Merci ! Nous vous recontactons sous 24 heures ouvrées.',
    fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'phone', label: 'Téléphone' }, { key: 'company', label: 'Entreprise' }, { key: 'need', label: 'Accompagnement souhaité' }, { key: 'budget', label: 'Budget' }] },
  { name: 'Inscription — Le Regard Stratégique', slug: 'newsletter', list: 'Newsletter — Le Regard Stratégique', consent: 'J’accepte de recevoir la lettre de Kolo Brand Studio. Désinscription en un clic à tout moment.', success: 'Bienvenue ! Votre guide « Les 7 erreurs de marque » arrive dans votre boîte e-mail.',
    fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }] },
];
const PAGES = [
  { title: 'Audit de marque offert', slug: 'audit-offert', seo: { title: 'Audit de marque offert — Kolo Brand Studio', description: 'Audit de marque et de présence en ligne offert aux 10 premières entreprises du mois, à Abidjan ou en visio.', image: photo(P.atelier) }, blocks: [
    { type: 'hero', title: 'Votre marque mérite d’être vue, et choisie.', subtitle: 'Audit de marque et de présence en ligne offert aux 10 premières entreprises du mois. 30 minutes pour savoir quoi corriger en premier.', cta: 'Je réserve mon audit', ctaHref: '#form', image: photo(P.atelier, 'webp') },
    { type: 'text', title: 'Ce que vous obtenez', text: 'Un regard extérieur et stratégique sur votre positionnement, votre identité visuelle et vos canaux (site, réseaux sociaux, WhatsApp).\nTrois priorités concrètes, classées selon leur effet sur vos ventes.\nAucun engagement : vous repartez avec un plan d’action, que vous travailliez avec nous ou non.' },
    { type: 'image', url: photo(P.equipe, 'webp'), alt: 'Équipe Kolo Brand Studio en atelier' },
    { type: 'text', title: 'Comment ça se passe', text: '1. Vous remplissez le formulaire ci-dessous (1 minute).\n2. Vous choisissez votre créneau de 30 minutes, en visio ou à Abidjan.\n3. Nous analysons votre marque avant l’échange, puis nous vous présentons nos recommandations.' },
    { type: 'form', formSlug: 'demande-audit', title: 'Réservez votre audit offert', cta: 'Réserver mon audit offert', consent: 'J’accepte d’être recontacté(e) par Kolo Brand Studio au sujet de mon audit.', extra: [{ name: 'company', label: 'Entreprise', required: true }, { name: 'need', label: 'Votre besoin principal', options: NEEDS }] }] },
  { title: 'Nos accompagnements', slug: 'nos-offres', seo: { title: 'Accompagnements de marque — Kolo Brand Studio', description: 'Audit, identité visuelle, stratégie digitale, campagnes, sites web et réseaux sociaux pour les entreprises en Côte d’Ivoire.', image: photo(P.reunion) }, blocks: [
    { type: 'hero', title: 'Une marque visible et rentable, de la stratégie à l’exécution.', subtitle: 'Kolo Brand Studio accompagne les entreprises et les dirigeants en Côte d’Ivoire : positionnement, identité, contenus et campagnes qui génèrent des demandes.', cta: 'Demander un devis', ctaHref: '#form', image: photo(P.reunion, 'webp') },
    { type: 'text', title: 'Audit et stratégie de marque', text: 'Diagnostic de votre positionnement, de votre image et de vos canaux, puis feuille de route priorisée.' },
    { type: 'text', title: 'Identité visuelle', text: 'Logo, charte graphique, supports : une image cohérente et reconnaissable sur tous vos points de contact.' },
    { type: 'image', url: photo(P.dirigeante, 'webp'), alt: 'Dirigeante accompagnée par Kolo Brand Studio' },
    { type: 'text', title: 'Stratégie digitale et réseaux sociaux', text: 'Ligne éditoriale, calendrier, création de contenus et animation mensuelle de vos réseaux.' },
    { type: 'text', title: 'Campagnes et sites web', text: 'Campagnes de lancement, publicité en ligne et sites vitrines pensés pour transformer les visites en demandes de devis.' },
    { type: 'form', formSlug: 'demande-devis', title: 'Parlons de votre projet', cta: 'Envoyer ma demande', extra: [{ name: 'company', label: 'Entreprise', required: true }, { name: 'need', label: 'Accompagnement souhaité', options: NEEDS }, { name: 'budget', label: 'Budget envisagé', options: ['Moins de 500 000 FCFA', '500 000 à 1,5 M FCFA', '1,5 à 3 M FCFA', 'Plus de 3 M FCFA', 'À définir ensemble'] }] }] },
  { title: 'Le Regard Stratégique — la lettre de Kolo', slug: 'le-regard-strategique', seo: { title: 'Le Regard Stratégique — la lettre de Kolo Brand Studio', description: 'Chaque mois, une analyse, une méthode et un cas concret pour rendre votre marque visible et rentable. Guide offert : les 7 erreurs de marque.', image: photo(P.collegues) }, blocks: [
    { type: 'hero', title: 'Le Regard Stratégique', subtitle: 'Chaque mois, une analyse, une méthode et un cas concret pour rendre votre marque visible et rentable. En cadeau : le guide « Les 7 erreurs de marque qui coûtent des clients ».', cta: 'Recevoir le guide', ctaHref: '#form', image: photo(P.collegues, 'webp') },
    { type: 'text', title: 'Ce que vous recevez', text: 'Une lettre par mois, pas plus.\nDes décryptages de marques et de campagnes, des méthodes applicables tout de suite.\nDésinscription en un clic, à tout moment.' },
    { type: 'form', formSlug: 'newsletter', title: 'Recevoir le guide et la lettre', cta: 'Je m’inscris', consent: 'J’accepte de recevoir la lettre de Kolo Brand Studio. Désinscription en un clic à tout moment.' }] },
];

// ——— Scénarios ———
// Étapes : [clé, type, config, suivante, sinon]. tpl:'Nom' renvoie au modèle d'e-mail du même nom.
const mail = (tpl, transactional = false) => ({ tpl, transactional });
const WORKFLOWS = [
  { name: 'Audit offert — accueil, qualification et relances', trigger: { type: 'form.submitted', filter: { slug: 'demande-audit' } }, steps: [
    ['s1', 'send_email', mail('Audit — demande reçue', true), 's2'], ['s2', 'assign', { admin: true }, 's3'], ['s3', 'add_tag', { tag: 'Audit demandé' }, 's4'],
    ['s4', 'create_deal', { name: 'Audit de marque — {{contact.first_name}} {{contact.last_name}}', value: 0 }, 's5'],
    ['s5', 'create_task', { title: 'Appeler {{contact.first_name}} {{contact.last_name}} pour fixer l’audit (besoin : {{contact.attributes.need|à préciser}})', taskType: 'call', dueInHours: 4, priority: 'high' }, 's6'],
    ['s6', 'notify', { title: 'Nouvelle demande d’audit : {{contact.first_name}} {{contact.last_name}}', body: 'Entreprise : {{contact.attributes.company|non précisée}}. Besoin : {{contact.attributes.need|à préciser}}.' }, 's7'],
    ['s7', 'wait', { days: 2 }, 's8'], ['s8', 'condition', { field: '', operator: 'has_tag', value: 'RDV pris' }, 's14', 's9'],
    ['s9', 'send_email', mail('Audit — choisissez votre créneau (J+2)'), 's10'], ['s10', 'wait', { days: 3 }, 's11'],
    ['s11', 'condition', { field: '', operator: 'has_tag', value: 'RDV pris' }, 's14', 's12'],
    ['s12', 'send_email', mail('Audit — dernières places du mois (J+5)'), 's13'],
    ['s13', 'create_task', { title: 'Relancer {{contact.first_name}} sur WhatsApp : audit pas encore réservé', taskType: 'follow_up', dueInHours: 24, priority: 'normal' }, 's14'], ['s14', 'end', {}, null]] },
  { name: 'Rendez-vous réservé — confirmation et préparation', trigger: { type: 'meeting.booked' }, allow_reentry: true, steps: [
    ['s1', 'add_tag', { tag: 'RDV pris' }, 's2'], ['s2', 'send_email', mail('Rendez-vous — confirmation', true), 's3'], ['s3', 'assign', { admin: true }, 's4'],
    ['s4', 'create_task', { title: 'Préparer le rendez-vous de {{contact.first_name}} {{contact.last_name}} (analyser site et réseaux)', taskType: 'meeting', dueInHours: 12, priority: 'high' }, 's5'], ['s5', 'end', {}, null]] },
  { name: 'Lettre — série de bienvenue (3 e-mails)', trigger: { type: 'form.submitted', filter: { slug: 'newsletter' } }, steps: [
    ['s1', 'send_email', mail('Lettre — bienvenue et 7 erreurs de marque'), 's2'], ['s2', 'add_tag', { tag: 'Abonné lettre' }, 's3'], ['s3', 'wait', { days: 3 }, 's4'],
    ['s4', 'send_email', mail('Lettre — positionnement en 3 questions (J+3)'), 's5'], ['s5', 'wait', { days: 4 }, 's6'],
    ['s6', 'condition', { field: 'status', operator: 'eq', value: 'customer' }, 's8', 's7'], ['s7', 'send_email', mail('Lettre — votre audit offert (J+7)'), 's8'], ['s8', 'end', {}, null]] },
  { name: 'Demande de devis — prise en charge sous 24 h', trigger: { type: 'form.submitted', filter: { slug: 'demande-devis' } }, allow_reentry: true, steps: [
    ['s1', 'send_email', mail('Devis — demande reçue', true), 's2'], ['s2', 'assign', { admin: true }, 's3'], ['s3', 'add_tag', { tag: 'Devis demandé' }, 's4'],
    ['s4', 'create_deal', { name: '{{contact.attributes.need|Accompagnement}} — {{contact.attributes.company|}} {{contact.first_name}}', value: 0 }, 's5'],
    ['s5', 'create_task', { title: 'Rappeler {{contact.first_name}} pour son devis (budget : {{contact.attributes.budget|à préciser}})', taskType: 'quote', dueInHours: 2, priority: 'urgent' }, 's6'],
    ['s6', 'notify', { title: 'Demande de devis : {{contact.first_name}} {{contact.last_name}}', body: '{{contact.attributes.need|}} — budget {{contact.attributes.budget|non précisé}}.' }, 's7'], ['s7', 'end', {}, null]] },
  { name: 'Client gagné — bienvenue, avis, recommandation, suite', trigger: { type: 'deal.won' }, allow_reentry: true, steps: [
    ['s1', 'add_tag', { tag: 'Client' }, 's2'], ['s2', 'add_to_list', { list: 'Clients Kolo' }, 's3'], ['s3', 'send_email', mail('Client — bienvenue chez Kolo', true), 's4'],
    ['s4', 'create_task', { title: 'Organiser la réunion de lancement avec {{contact.first_name}} {{contact.last_name}}', taskType: 'meeting', dueInHours: 48, priority: 'high' }, 's5'],
    ['s5', 'wait', { days: 30 }, 's6'], ['s6', 'send_email', mail('Client — votre avis (J+30)'), 's7'], ['s7', 'wait', { days: 30 }, 's8'],
    ['s8', 'send_email', mail('Client — recommandation (J+60)'), 's9'], ['s9', 'wait', { days: 60 }, 's10'],
    ['s10', 'send_email', mail('Client — et maintenant ? (J+120)'), 's11'], ['s11', 'create_task', { title: 'Point trimestriel avec {{contact.first_name}} : nouveaux besoins ?', taskType: 'follow_up', dueInHours: 72, priority: 'normal' }, 's12'], ['s12', 'end', {}, null]] },
  { name: 'Opportunité perdue — reprise de contact à 60 jours', trigger: { type: 'deal.lost' }, allow_reentry: true, steps: [
    ['s1', 'add_tag', { tag: 'À recontacter' }, 's2'], ['s2', 'wait', { days: 60 }, 's3'], ['s3', 'condition', { field: 'status', operator: 'eq', value: 'customer' }, 's6', 's4'],
    ['s4', 'send_email', mail('Reprise de contact (opportunité perdue, J+60)'), 's5'], ['s5', 'create_task', { title: 'Reprendre contact avec {{contact.first_name}} {{contact.last_name}}', taskType: 'follow_up', dueInHours: 72, priority: 'normal' }, 's6'], ['s6', 'end', {}, null]] },
  { name: 'Paiement reçu — remerciement', trigger: { type: 'payment.succeeded' }, allow_reentry: true, steps: [
    ['s1', 'send_email', mail('Paiement reçu — merci', true), 's2'], ['s2', 'add_tag', { tag: 'A payé' }, 's3'], ['s3', 'end', {}, null]] },
  { name: 'Panier abandonné — rappel et aide', trigger: { type: 'cart.abandoned' }, allow_reentry: true, steps: [
    ['s1', 'send_email', mail('Panier abandonné — rappel'), 's2'], ['s2', 'create_task', { title: 'Panier abandonné : proposer de l’aide à {{contact.first_name}} sur WhatsApp', taskType: 'follow_up', dueInHours: 24, priority: 'normal' }, 's3'], ['s3', 'end', {}, null]] },
  { name: 'Anniversaire — vœux et code -10 %', trigger: { type: 'date.birthday' }, allow_reentry: true, steps: [
    ['c1', 'create_coupon', ANNIV_COUPON, 's1'], ['s1', 'send_email', mail('Anniversaire — code -10 %'), 'n1'],
    ['n1', 'notify', { title: 'Anniversaire de {{contact.first_name}} : code {{event.coupon.code}} envoyé', body: '10 % de réduction, valable jusqu’au {{event.coupon.expires}}. À appliquer dans le devis (champ « Code de réduction »).' }, 's2'], ['s2', 'end', {}, null]] },
  { name: 'Ticket ouvert — accusé de réception', trigger: { type: 'ticket.created' }, allow_reentry: true, steps: [
    ['s1', 'send_email', mail('Ticket — accusé de réception', true), 's2'], ['s2', 'end', {}, null]] },
];

// ——— Campagnes de promotion programmées (9 h, heure d'Abidjan = UTC) ———
const promo = (name, at, subject, intro, offer, imgKey) => ({ name, at, subject, blocks: [hello, txt(intro), img(imgKey, 'Kolo Brand Studio'), txt(offer), btnA('Je réserve mon audit gratuit', URL.rdv), txt(WA_TXT), ...sign] });
const CAMPAIGNS = [
  promo('Promo décembre — préparez 2027', '2026-12-22T09:00:00Z', 'Préparez 2027 avec un audit gratuit de votre marque',
    'L’année se termine. C’est le bon moment pour regarder votre marque avec du recul et décider de ce qui change en 2027.',
    'Jusqu’au 31 décembre, réservez votre audit gratuit : vous nous envoyez le lien de votre page, nous l’analysons, et vous commencez janvier avec vos priorités en main. Sans engagement.', 'atelier'),
  promo('Promo janvier — nouvelle année, nouvelle marque', '2027-01-06T09:00:00Z', 'Janvier : 10 audits gratuits de marque',
    'Bonne année. Nouveaux objectifs, nouveaux clients à convaincre : votre marque est-elle prête à vous suivre ?',
    'En janvier, l’audit gratuit est réservé aux 10 premières entreprises inscrites. Message, image, réseaux, moyens de contact : en 30 minutes, vous savez quoi corriger en premier.', 'equipe'),
  promo('Promo février — faites aimer votre marque', '2027-02-03T09:00:00Z', 'Février : ce qui fait qu’un client revient et vous recommande',
    'Un client qui revient et qui vous recommande a d’abord compris ce que vous promettez, puis constaté que vous tenez cette promesse à chaque contact.',
    'Les 10 audits gratuits de février sont ouverts : nous regardons ce qui rend votre marque claire et ce qui freine encore les prises de contact.', 'collegues'),
  promo('Promo mars — le bon moment pour lancer', '2027-03-03T09:00:00Z', 'Mars : préparez votre lancement avec une marque prête',
    'Le premier trimestre se termine : c’est le moment de lancer ce qui était prévu pour cette année.',
    'Avant de lancer, vérifiez que votre marque est prête : audit gratuit pour les 10 premières entreprises inscrites en mars.', 'dirigeante'),
];

// ——— Offres du site, secteurs, page de liens, promotions par offre (voir kit-offres.mjs) ———
import { kitOffres } from './kit-offres.mjs';
const K = kitOffres({ URL, P, photo, hello, sign, img, btn, btnA, txt, WA_TXT, mail });
TEMPLATES.push(...K.TEMPLATES); FORMS.push(...K.FORMS); PAGES.push(...K.PAGES); WORKFLOWS.push(...K.WORKFLOWS); LISTS.push(...K.LISTS); CAMPAIGNS.push(...K.CAMPAIGNS);

// ——— Fidélisation (3 programmes de points) et modèles de réponse des conversations (voir kit-fidelite.mjs) ———
import { kitFidelite } from './kit-fidelite.mjs';
const F = kitFidelite({ URL, P, photo, hello, sign, img, btn, btnA, txt, WA_TXT, mail });
TEMPLATES.push(...F.TEMPLATES); FORMS.push(...F.FORMS); PAGES.push(...F.PAGES); WORKFLOWS.push(...F.WORKFLOWS);

// ——— Funnel marketing TOFU → MOFU → BOFU → client → montée en gamme (voir kit-funnel.mjs et l'onglet « Funnel marketing ») ———
import { kitFunnel } from './kit-funnel.mjs';
const FN = kitFunnel({ URL, P, photo, hello, sign, img, btn, btnA, txt, WA_TXT, mail, O: K.O, px: K.px });
TEMPLATES.push(...FN.TEMPLATES); FORMS.push(...FN.FORMS); PAGES.push(...FN.PAGES); WORKFLOWS.push(...FN.WORKFLOWS); K.PRODUCTS.push(...FN.PRODUCTS);
// Bio des réseaux (kolo-liens) : le test de marque et les packs, juste après le diagnostic sectoriel. Page des offres : renvoi vers les packs.
{ const blocks = PAGES.find((p) => p.slug === 'kolo-liens').blocks;
  const [test, packs] = FN.LIENS_EXTRA;
  blocks.find((b) => b.title === 'Commencer gratuitement').items.push(test);
  blocks.find((b) => b.title?.startsWith('Prestations ponctuelles')).items.push(packs);
  K.NOS_OFFRES.splice(K.NOS_OFFRES.findIndex((b) => b.type === 'form'), 0, FN.NOS_OFFRES_CTA); }

// ——— Génération SQL ———
let n = 0;
const lit = (s) => { const tag = `$k${++n}$`; if (String(s).includes(tag)) throw new Error('tag'); return `${tag}${s}${tag}`; };
const json = (o) => `${lit(JSON.stringify(o))}::jsonb`;
function stepCfg(type, cfg) {
  const parts = [];
  for (const [k, v] of Object.entries(cfg)) {
    if (k === 'tpl') parts.push(`'templateId', (select id from email_templates where workspace_id=ws and name=${lit(v)} limit 1)`);
    else if (k === 'admin') parts.push(`'userIds', jsonb_build_array(adm)`);
    else if (k === 'program') parts.push(`'programId', (select id from loyalty_programs where workspace_id=ws and name=${lit(v)} limit 1)`);
    else if (k === 'list') parts.push(`'listId', (select id from lists where workspace_id=ws and name=${lit(v)} limit 1)`);
    else parts.push(`${lit(k)}, ${typeof v === 'object' ? json(v) : typeof v === 'string' ? `${lit(v)}::text` : `${JSON.stringify(v)}`}`);
  }
  return parts.length ? `jsonb_build_object(${parts.join(', ')})` : `'{}'::jsonb`;
}

const out = [];
out.push(`-- Kit d'automatisation Kolo Brand Studio — généré par apps/api/scripts/kit-automatisations.mjs. Relançable sans doublon.`);
out.push(`DO $kit$\nDECLARE ws uuid; adm uuid; wid uuid; cid uuid; ts timestamptz;\nBEGIN`);
out.push(`  select id into ws from workspaces order by created_at limit 1;\n  select id into adm from users where workspace_id=ws and status='active' order by created_at limit 1;`);
for (const [name, desc] of LISTS) out.push(`  insert into lists (workspace_id, name, description) select ws, ${lit(name)}, ${lit(desc)} where not exists (select 1 from lists where workspace_id=ws and name=${lit(name)});`);
for (const p of F.PROGRAMS) out.push(`  insert into loyalty_programs (workspace_id, name, points_per_unit, tiers, rewards, expiry_days, terms) select ws, ${lit(p.name)}, ${p.points_per_unit}, ${json(p.tiers)}, ${json(p.rewards)}, ${p.expiry_days}, ${lit(p.terms)} where not exists (select 1 from loyalty_programs where workspace_id=ws and name=${lit(p.name)});`);
for (const p of K.PRODUCTS) out.push(`  insert into products (workspace_id, name, sku, category, description, price, currency, image_url, active) select ws, ${lit(p.name)}, ${lit(p.sku)}, ${lit(p.category)}, ${lit(p.description)}, ${p.price}, 'XOF', ${lit(p.image_url)}, true where not exists (select 1 from products where workspace_id=ws and (sku=${lit(p.sku)} or name=${lit(p.name)}));`);
for (const r of F.REPLIES) out.push(`  insert into reply_templates (workspace_id, name, body) select ws, ${lit(r.name)}, ${lit(r.body)} where not exists (select 1 from reply_templates where workspace_id=ws and name=${lit(r.name)});`);
for (const [name, old] of Object.entries(F.REPLIES_OLD)) { const r = F.REPLIES.find((x) => x.name === name); out.push(`  update reply_templates set body=${lit(r.body)} where workspace_id=ws and name=${lit(name)} and body=${lit(old)};`); }
// Fiches produits dont le texte a été réécrit (prix de départ selon la complexité) : seulement si personne ne les a modifiées.
for (const p of K.PRODUCTS) if (p.ancienne && p.ancienne !== p.description) out.push(`  update products set description=${lit(p.description)} where workspace_id=ws and sku=${lit(p.sku)} and description=${lit(p.ancienne)};`);
// Ancien modèle de réponse de démonstration « Tarifs » (prix erroné) : remplacé s'il n'a pas été modifié.
out.push(`  update reply_templates set body=${lit("Bonjour, merci pour votre message. Nos formules mensuelles : Essentiel à 250 000 FCFA par mois, Croissance à 400 000 FCFA par mois. Nos prestations ponctuelles démarrent à 50 000 FCFA (audit digital complet) ; leur prix évolue selon la complexité de votre projet et il est confirmé dans un devis. Je vous propose un appel de 15 minutes pour cadrer votre besoin.")} where workspace_id=ws and name='Tarifs' and body like 'Bonjour, merci pour votre message ! Nos prestations démarrent à 250 000 FCFA pour un audit de marque.%';`);
for (const t of TEMPLATES) out.push(`  insert into email_templates (workspace_id, name, channel, category, subject, blocks, transactional) select ws, ${lit(t.name)}, 'email', ${lit(t.category)}, ${lit(t.subject)}, ${json(t.blocks)}, ${!!t.transactional} where not exists (select 1 from email_templates where workspace_id=ws and name=${lit(t.name)});`);
for (const f of FORMS) out.push(`  insert into forms (workspace_id, name, slug, fields, list_id, consent_text, success_message) select ws, ${lit(f.name)}, ${lit(f.slug)}, ${json(f.fields)}, ${f.list ? `(select id from lists where workspace_id=ws and name=${lit(f.list)} limit 1)` : 'null'}, ${lit(f.consent)}, ${lit(f.success)} where not exists (select 1 from forms where slug=${lit(f.slug)});`);
for (const p of PAGES) out.push(`  insert into landing_pages (workspace_id, title, slug, status, published_at, blocks, seo) select ws, ${lit(p.title)}, ${lit(p.slug)}, 'published', now(), ${json(p.blocks)}, ${json(p.seo)} where not exists (select 1 from landing_pages where slug=${lit(p.slug)});`);
// Ancienne version de « Nos accompagnements » remplacée par les vraies offres, seulement si personne ne l'a modifiée.
out.push(`  update landing_pages set blocks=${json(K.NOS_OFFRES)}, seo = seo || ${json({ description: 'Offres Essentiel (250 000 FCFA/mois), Croissance (400 000 FCFA/mois), Sur mesure, audit digital, identité de marque, stratégie de marque et site vitrine à Abidjan.' })}, updated_at=now() where slug='nos-offres' and blocks->0->>'title' = ${lit('Une marque visible et rentable, de la stratégie à l’exécution.')};`);
// Mise à jour des e-mails, campagnes programmées et pages de la version 1 du kit (réécriture selon le brand book) :
// seulement les éléments que personne n'a modifiés depuis (sujet et contenu encore identiques à la version 1).
const VERSIONS = ['./kit-version-1.json', './kit-version-2.json', './kit-version-3.json', './kit-version-4.json', './kit-version-5.json', './kit-version-6.json', './kit-version-7.json'].map((f) => JSON.parse(readFileSync(new URL_(f, import.meta.url), 'utf8')));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const V of VERSIONS) {
  for (const t of TEMPLATES) {
    const o = V.templates[t.name];
    if (o && !(o.subject === t.subject && same(o.blocks, t.blocks))) out.push(`  update email_templates set subject=${lit(t.subject)}, blocks=${json(t.blocks)} where workspace_id=ws and name=${lit(t.name)} and subject=${lit(o.subject)} and blocks=${json(o.blocks)};`);
  }
  for (const c of CAMPAIGNS) {
    const o = V.campaigns[c.name];
    if (o && !(o.subject === c.subject && same(o.blocks, c.blocks))) out.push(`  update campaigns set subject=${lit(c.subject)}, blocks=${json(c.blocks)} where workspace_id=ws and name=${lit(c.name)} and status in ('scheduled','draft') and subject=${lit(o.subject)} and blocks=${json(o.blocks)};`);
  }
  for (const p of PAGES) {
    const o = p.slug === 'nos-offres' ? V.nosOffres : V.pages[p.slug]?.blocks;
    const nb = p.slug === 'nos-offres' ? K.NOS_OFFRES : p.blocks;
    if (o && !same(o, nb)) out.push(`  update landing_pages set blocks=${json(nb)}, updated_at=now() where slug=${lit(p.slug)} and blocks=${json(o)};`);
  }
}
out.push(`  insert into booking_pages (workspace_id, slug, title, owner_id, duration_min) select ws, 'audit-kolo', 'Audit de marque offert (30 min)', adm, 30 where not exists (select 1 from booking_pages where slug='audit-kolo');`);
// KOLOANNIV : un code personnel par client (KOLOANNIV-XXXXX, 10 %, 30 jours, usage unique) remplace l'ancien code commun.
out.push(`  update coupons set expires_at=now() where workspace_id=ws and code='KOLOANNIV' and contact_id is null and used_at is null and (expires_at is null or expires_at > now());`);
// Scénario anniversaire de la version 1 (e-mail seul) : remplacé par création du code, e-mail, notification, s'il n'a pas été modifié.
{ const w = WORKFLOWS.find((x) => x.name === 'Anniversaire — vœux et code -10 %');
  out.push(`  select id into wid from workflows where workspace_id=ws and name=${lit(w.name)} and (select count(*) from workflow_steps where workflow_id=workflows.id)=2 and not exists (select 1 from workflow_steps where workflow_id=workflows.id and type='create_coupon');`);
  out.push(`  IF wid IS NOT NULL AND NOT EXISTS (select 1 from workflow_executions where workflow_id=wid and status in ('running','waiting')) THEN`);
  out.push(`    delete from workflow_steps where workflow_id=wid;`);
  w.steps.forEach(([key, type, cfg, next, els], i) => out.push(`    insert into workflow_steps (workspace_id, workflow_id, key, type, config, next_key, else_key, position) values (ws, wid, '${key}', '${type}', ${stepCfg(type, cfg)}, ${next ? `'${next}'` : 'null'}, ${els ? `'${els}'` : 'null'}, ${i});`));
  out.push(`  END IF;`); }
out.push(`  insert into segments (workspace_id, name, definition) select ws, 'Prospects chauds (score ≥ 40)', ${json({ op: 'and', rules: [{ field: 'score', operator: 'gt', value: 39 }, { field: 'status', operator: 'neq', value: 'customer' }] })} where not exists (select 1 from segments where workspace_id=ws and name='Prospects chauds (score ≥ 40)');`);
out.push(`  insert into segments (workspace_id, name, definition) select ws, 'Demandes d’audit sans rendez-vous', ${json({ op: 'and', rules: [{ field: 'tags', operator: 'has_tag', value: 'Audit demandé' }, { field: 'tags', operator: 'not_has_tag', value: 'RDV pris' }] })} where not exists (select 1 from segments where workspace_id=ws and name='Demandes d’audit sans rendez-vous');`);
for (const w of WORKFLOWS) {
  out.push(`  IF NOT EXISTS (select 1 from workflows where workspace_id=ws and name=${lit(w.name)}) THEN`);
  out.push(`    insert into workflows (workspace_id, name, status, trigger, allow_reentry) values (ws, ${lit(w.name)}, 'active', ${json(w.trigger)}, ${!!w.allow_reentry}) returning id into wid;`);
  w.steps.forEach(([key, type, cfg, next, els], i) => out.push(`    insert into workflow_steps (workspace_id, workflow_id, key, type, config, next_key, else_key, position) values (ws, wid, '${key}', '${type}', ${stepCfg(type, cfg)}, ${next ? `'${next}'` : 'null'}, ${els ? `'${els}'` : 'null'}, ${i});`));
  out.push(`  END IF;`);
}
for (const c of CAMPAIGNS) {
  out.push(`  IF NOT EXISTS (select 1 from campaigns where workspace_id=ws and name=${lit(c.name)}) AND ${lit(c.at)}::timestamptz > now() THEN`);
  out.push(`    ts := ${lit(c.at)}::timestamptz;`);
  out.push(`    insert into campaigns (workspace_id, name, channel, status, subject, sender_name, blocks, audience, scheduled_at, created_by) values (ws, ${lit(c.name)}, 'email', 'scheduled', ${lit(c.subject)}, 'Kolo Brand Studio', ${json(c.blocks)}, jsonb_build_object('list_ids', (select coalesce(jsonb_agg(id), '[]'::jsonb) from lists where workspace_id=ws and name = any(array[${(c.lists ?? ['Newsletter — Le Regard Stratégique']).map(lit).join(', ')}])), 'segment_ids', '[]'::jsonb), ts, adm) returning id into cid;`);
  out.push(`    insert into jobs (queue, name, data, job_key, run_at, max_attempts, backoff_ms) values ('messaging', 'campaign', jsonb_build_object('campaignId', cid), 'campaign-' || cid || '-' || (extract(epoch from ts) * 1000)::bigint, ts, 5, 5000) on conflict (job_key) do nothing;`);
  out.push(`  END IF;`);
}
out.push(`END $kit$;`);
process.stdout.write(out.join('\n') + '\n');
