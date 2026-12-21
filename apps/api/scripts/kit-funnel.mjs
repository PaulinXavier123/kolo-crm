// Kit « funnel marketing » : relie les briques existantes (pages d'offres, audit gratuit, lettre, secteur, WhatsApp AUDIT,
// client gagné, fidélité) en un parcours complet TOFU → MOFU → BOFU → client → montée en gamme → fidélité, et ajoute ce qui manquait :
//  - TOFU : le « Test de marque en 2 minutes » (page + formulaire + résultat personnalisé selon les réponses) ;
//  - MOFU : la suite de la lettre (3 e-mails pour aider à choisir, avec arrêt dès qu'une demande est faite) ;
//  - BOFU : les packs (plusieurs offres combinées), leur page, leur formulaire et leurs relances ;
//  - Après la vente : une montée en gamme par offre signée (l'offre suivante, au bon moment, avec une tâche pour l'équipe).
// Importé par kit-automatisations.mjs. Les noms utilisés ici sont repris par apps/api/src/modules/funnel.ts (onglet Funnel marketing).

export function kitFunnel(h) {
  const { URL, P, photo, hello, sign, img, btn, btnA, txt, WA_TXT, mail, O, px } = h;
  const lien = (slug) => `${URL.app}/p/${slug}/`;
  const by = Object.fromEntries(O.map((o) => [o.key, o]));
  const TEMPLATES = [], FORMS = [], PAGES = [], WORKFLOWS = [], PRODUCTS = [];
  const CONSENT = 'J’accepte que Kolo Brand Studio me recontacte au sujet de ma demande (e-mail et WhatsApp).';
  // Arrêt des relances dès qu'un signal plus fort existe (rendez-vous, client, devis ou pack demandé).
  const stop = (k, next, tags = ['RDV pris', 'Client', 'Devis demandé', 'Pack demandé']) => tags.map((t, i) => [`${k}${i}`, 'condition', { field: '', operator: 'has_tag', value: t }, 'fin', i < tags.length - 1 ? `${k}${i + 1}` : next]);

  // ——— TOFU : Test de marque en 2 minutes ———
  const Q = {
    publications: { label: 'Vous publiez sur vos réseaux…', options: ['Plusieurs fois par semaine', 'De temps en temps', 'Presque jamais'] },
    identite: { label: 'Votre logo et vos couleurs…', options: ['Charte complète et respectée', 'Un logo, sans charte', 'Pas de logo professionnel'] },
    site: { label: 'Votre site internet…', options: ['Il m’apporte des demandes', 'Il existe, sans demandes', 'Pas de site'] },
    pub: { label: 'La publicité en ligne (Facebook, Instagram)…', options: ['Suivie chaque semaine', 'Essayée sans résultat', 'Jamais faite'] },
    objectif: { label: 'Votre priorité des 3 prochains mois', options: ['Être plus visible', 'Recevoir des demandes de clients', 'Changer d’image', 'Clarifier mon positionnement'] },
  };
  FORMS.push({ name: 'Test de marque en 2 minutes', slug: 'test-marque', list: 'Prospects — offres Kolo', consent: CONSENT,
    success: 'Merci. Votre résultat arrive dans votre boîte e-mail dans quelques minutes, avec la priorité à traiter en premier.',
    fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'phone', label: 'Téléphone (WhatsApp)' },
      ...Object.entries(Q).map(([key, q]) => ({ key, label: q.label, required: true, options: q.options }))] });
  PAGES.push({ title: 'Test de marque en 2 minutes', slug: 'test-de-marque',
    seo: { title: 'Votre marque est-elle prête à vendre ? Le test en 2 minutes | Kolo Brand Studio', description: '5 questions sur votre image, vos réseaux, votre site et votre publicité. Vous recevez par e-mail la priorité à traiter en premier et la solution adaptée.', image: photo(P.dirigeante) },
    blocks: [
      { type: 'hero', title: 'Votre marque est-elle prête à vendre ?', subtitle: 'Faites le test en 2 minutes : 5 questions sur votre image, vos réseaux, votre site et votre publicité. Vous recevez par e-mail la priorité à traiter en premier, avec des conseils applicables tout de suite.', cta: 'Je fais le test', ctaHref: '#form', image: photo(P.dirigeante, 'webp') },
      { type: 'features', title: 'Ce que le test regarde', items: [
        { title: 'Votre image', text: 'Un logo et des couleurs cohérents inspirent confiance au premier regard.' },
        { title: 'Votre régularité', text: 'Une page qui publie peu donne l’impression d’une entreprise à l’arrêt.' },
        { title: 'Votre site', text: 'Vos prospects vérifient votre sérieux en ligne avant de vous écrire.' },
        { title: 'Votre publicité', text: 'Être vu ne suffit pas : il faut que les bonnes personnes vous écrivent.' }] },
      { type: 'form', formSlug: 'test-marque', title: 'Mon test de marque', cta: 'Recevoir mon résultat', consent: CONSENT,
        extra: Object.entries(Q).map(([name, q]) => ({ name, label: q.label, required: true, options: q.options })) },
      { type: 'text', title: 'Et ensuite ?', text: 'Votre résultat vous indique par quoi commencer. Si vous voulez aller plus loin, l’audit gratuit de votre page est offert aux 10 premières entreprises du mois.' }] });

  // Un résultat par priorité : le constat, deux conseils applicables seuls, puis l'offre qui y répond (un seul bouton).
  const R = [
    { key: 'identite', o: by.identite, sujet: 'Votre résultat : commencez par votre image',
      constat: 'Votre marque n’a pas encore d’identité professionnelle. C’est la première chose que vos prospects voient, avant même de lire votre offre.',
      conseils: ['Utilisez partout le même nom, la même photo de profil et les mêmes deux couleurs, dès aujourd’hui.', 'Écrivez en une phrase ce que vous faites et pour qui, et placez-la en tête de vos pages.'] },
    { key: 'site', o: by.site, sujet: 'Votre résultat : donnez une vitrine à votre marque',
      constat: 'Vous n’avez pas de site. Un prospect qui hésite, un partenaire ou une institution vérifient votre sérieux en ligne avant de vous contacter.',
      conseils: ['Créez une fiche Google Business Profile avec vos horaires, votre adresse et votre numéro WhatsApp.', 'Rassemblez vos 3 meilleures réalisations, avec photos : ce sera le cœur de votre futur site.'] },
    { key: 'strategie', o: by.strategie, sujet: 'Votre résultat : clarifiez votre positionnement',
      constat: 'Votre priorité est de clarifier votre positionnement. Une offre solide mais mal comprise vend moins qu’elle ne le mérite.',
      conseils: ['Notez les 3 questions que vos clients vous posent le plus : votre message doit y répondre.', 'Listez vos 3 concurrents principaux et ce qui vous distingue de chacun, en une ligne.'] },
    { key: 'essentiel', o: by.essentiel, sujet: 'Votre résultat : publiez avec régularité',
      constat: 'Vos réseaux sociaux ne sont pas animés régulièrement. Une page qui publie peu donne l’impression d’une entreprise à l’arrêt.',
      conseils: ['Fixez un rythme tenable, par exemple 2 publications par semaine, toujours les mêmes jours.', 'Alternez trois types de publications : une réalisation, un conseil, une coulisse de votre équipe.'] },
    { key: 'croissance', o: by.croissance, sujet: 'Votre résultat : transformez votre visibilité en demandes',
      constat: 'Vous voulez recevoir des demandes de clients. La publicité ciblée y répond, à condition d’être suivie et ajustée chaque semaine.',
      conseils: ['Ajoutez un bouton WhatsApp sur chacune de vos pages et dans vos publications.', 'Avant toute publicité, choisissez une seule action à obtenir : un message, un appel ou une demande de devis.'] },
    { key: 'audit-digital', o: by['audit-digital'], sujet: 'Votre résultat : mesurez ce qui rapporte',
      constat: 'Votre marque a déjà de bonnes bases. L’étape suivante consiste à savoir précisément ce qui vous apporte des clients, et ce qui vous coûte sans rapporter.',
      conseils: ['Demandez à chaque nouveau client comment il vous a connu, et notez-le.', 'Comparez vos 10 dernières publications : lesquelles ont apporté des messages ?'] },
  ];
  for (const r of R) TEMPLATES.push({ name: `Test de marque — résultat : ${r.o.nom}`, category: 'Funnel', transactional: true, subject: r.sujet, blocks: [hello,
    txt('Merci d’avoir fait le test de marque Kolo. Voici votre résultat.'),
    txt(r.constat), img(r.o.ph, r.o.nom),
    txt(`Deux actions à faire vous-même dès cette semaine :\n1. ${r.conseils[0]}\n2. ${r.conseils[1]}`),
    txt(`Si vous préférez être accompagné(e) : ${r.o.nom} (${px(r.o)}). ${r.o.accroche}`),
    btn(`Découvrir ${r.o.nom}`, lien(r.o.slug)), txt(WA_TXT), ...sign] });
  TEMPLATES.push(
    { name: 'Test de marque — votre audit offert (J+3)', category: 'Funnel', subject: '{{contact.first_name|Votre marque}} : et si on regardait votre page ensemble ?', blocks: [hello,
      txt('Il y a trois jours, vous avez fait le test de marque Kolo. Le résultat donne une priorité. L’audit gratuit va plus loin : nous regardons votre page avec vous et vous repartez avec 3 actions précises.'),
      txt('L’audit dure 30 minutes. Il est offert aux 10 premières entreprises du mois, dans l’ordre des réservations.'),
      img('atelier', 'Audit de marque avec Kolo Brand Studio'), btnA('Je réserve mon audit gratuit', URL.rdv), txt(WA_TXT), ...sign] },
    { name: 'Test de marque — plusieurs besoins ? (J+7)', category: 'Funnel', subject: 'Image, réseaux, site : faut-il tout faire en même temps ?', blocks: [hello,
      txt('Le test de marque fait souvent apparaître plusieurs chantiers à la fois : une image à moderniser, des réseaux à animer, un site à créer.'),
      txt('Les packs Kolo combinent deux offres qui se complètent, avec un seul interlocuteur et un calendrier coordonné : votre nouvelle identité sert directement vos publications et votre site.'),
      img('equipe', 'Équipe Kolo Brand Studio'), btn('Voir les packs Kolo', lien('packs-kolo')), ...sign] });
  const routes = [
    ['r1', { field: 'event.data.identite', operator: 'eq', value: 'Pas de logo professionnel' }, 'identite'],
    ['r2', { field: 'event.data.site', operator: 'eq', value: 'Pas de site' }, 'site'],
    ['r3', { field: 'event.data.objectif', operator: 'eq', value: 'Clarifier mon positionnement' }, 'strategie'],
    ['r4', { field: 'event.data.publications', operator: 'neq', value: 'Plusieurs fois par semaine' }, 'essentiel'],
    ['r5', { field: 'event.data.objectif', operator: 'eq', value: 'Recevoir des demandes de clients' }, 'croissance'],
    ['r6', { field: 'event.data.pub', operator: 'eq', value: 'Essayée sans résultat' }, 'croissance'],
  ];
  const rk = (k) => R.find((x) => x.key === k);
  WORKFLOWS.push({ name: 'Funnel TOFU — test de marque : résultat personnalisé et suite', trigger: { type: 'form.submitted', filter: { slug: 'test-marque' } }, allow_reentry: true, steps: [
    ['s1', 'add_tag', { tag: 'Test de marque' }, 's2'], ['s2', 'assign', { admin: true }, 'r1'],
    ...routes.map(([key, cond, res], i) => [key, 'condition', cond, `a-${res}`, i < routes.length - 1 ? routes[i + 1][0] : 'a-audit-digital']),
    ...R.flatMap((r) => [[`a-${r.key}`, 'set_attribute', { field: 'attributes.recommandation', value: r.o.nom }, `m-${r.key}`], [`m-${r.key}`, 'send_email', mail(`Test de marque — résultat : ${r.o.nom}`, true), 'k']]),
    ['k', 'create_task', { title: 'Test de marque : écrire à {{contact.first_name}} ({{contact.phone|pas de numéro}}) pour commenter son résultat', taskType: 'call', dueInHours: 24, priority: 'high' }, 'n'],
    ['n', 'notify', { title: 'Test de marque reçu : {{contact.first_name}}', body: 'Image : {{event.data.identite}} · Réseaux : {{event.data.publications}} · Site : {{event.data.site}} · Pub : {{event.data.pub}} · Priorité : {{event.data.objectif}}.' }, 'w1'],
    ['w1', 'wait', { days: 3 }, 'c10'], ...stop('c1', 'e1'), ['e1', 'send_email', mail('Test de marque — votre audit offert (J+3)'), 'w2'],
    ['w2', 'wait', { days: 4 }, 'c20'], ...stop('c2', 'e2'), ['e2', 'send_email', mail('Test de marque — plusieurs besoins ? (J+7)'), 'g'],
    ['g', 'add_tag', { tag: 'Séquence test terminée' }, 'fin'], ['fin', 'end', {}, null]] });

  // ——— MOFU : suite de la lettre « Le Regard Stratégique » (après la série de bienvenue) ———
  TEMPLATES.push(
    { name: 'Nurture — quelle offre pour votre situation ? (J+10)', category: 'Funnel', subject: 'Quelle offre Kolo pour votre situation ?', blocks: [hello,
      txt('Depuis votre inscription à la lettre, vous avez lu nos conseils sur la marque et le positionnement. Voici comment nos offres répondent aux situations que nous rencontrons le plus :'),
      txt(`Prestations ponctuelles : prix de départ, ajusté selon la complexité de votre projet.\n• Pas de logo professionnel : ${by.identite.nom} (${by.identite.prix}).\n• Pas de site, ou un site sans demandes : ${by.site.nom} (${by.site.prix}).\n• Des réseaux irréguliers : ${by.essentiel.nom} (${by.essentiel.prix}${by.essentiel.periode}).\n• De la visibilité mais peu de demandes : ${by.croissance.nom} (${by.croissance.prix}${by.croissance.periode}).\n• Une offre mal comprise : ${by.strategie.nom} (${by.strategie.prix}).\n• Besoin de savoir ce qui rapporte : ${by['audit-digital'].nom} (${by['audit-digital'].prix}).`),
      txt('Vous hésitez ? Le test de marque vous donne la priorité en 2 minutes.'),
      img('dirigeante', 'Dirigeante accompagnée par Kolo Brand Studio'), btn('Je fais le test de marque', lien('test-de-marque')), ...sign] },
    { name: 'Nurture — notre méthode, étape par étape (J+17)', category: 'Funnel', subject: 'Comment nous travaillons, du diagnostic aux résultats', blocks: [hello,
      txt('Avant de vous engager, vous voulez savoir comment cela se passe concrètement. Voici notre méthode, la même pour chaque client :'),
      txt('1. Diagnostic : vos pages, vos concurrents, votre image.\n2. Stratégie : une approche validée avec vous avant toute production.\n3. Production : contenus, visuels, campagnes ou site, selon l’offre.\n4. Mesure : chaque mois, les chiffres obtenus, avec leur source.\n5. Fidélisation : suivi et ajustements continus.'),
      txt('Hôtel Yatchenin, HCS Consulting, la Mairie de Korhogo ou la FIHB ont commencé par l’étape 1. L’audit gratuit en est la première version, offerte aux 10 premières entreprises du mois.'),
      img('reunion', 'Réunion de diagnostic chez Kolo Brand Studio'), btnA('Je réserve mon audit gratuit', URL.rdv), ...sign] },
    { name: 'Nurture — combiner plusieurs offres (J+24)', category: 'Funnel', subject: 'Votre identité, vos réseaux et votre site, coordonnés', blocks: [hello,
      txt('Une nouvelle identité donne toute sa force quand elle se retrouve sur vos réseaux et votre site. Un site donne des résultats quand il reçoit des visiteurs.'),
      txt('C’est pourquoi nous proposons des packs : deux offres qui se complètent, un seul interlocuteur, un calendrier coordonné. Le montant est la somme des prestations, confirmé dans la proposition commerciale.'),
      img('collegues', 'Équipe Kolo Brand Studio'), btn('Voir les packs Kolo', lien('packs-kolo')), ...sign] });
  WORKFLOWS.push({ name: 'Funnel MOFU — lettre : aider à choisir (J+10, J+17, J+24)', trigger: { type: 'form.submitted', filter: { slug: 'newsletter' } }, steps: [
    ['w1', 'wait', { days: 10 }, 'c10'], ...stop('c1', 'e1'), ['e1', 'send_email', mail('Nurture — quelle offre pour votre situation ? (J+10)'), 'w2'],
    ['w2', 'wait', { days: 7 }, 'c20'], ...stop('c2', 'e2'), ['e2', 'send_email', mail('Nurture — notre méthode, étape par étape (J+17)'), 'w3'],
    ['w3', 'wait', { days: 7 }, 'c30'], ...stop('c3', 'e3'), ['e3', 'send_email', mail('Nurture — combiner plusieurs offres (J+24)'), 'g'],
    ['g', 'add_tag', { tag: 'Nurture terminé' }, 'fin'], ['fin', 'end', {}, null]] });

  // ——— BOFU : packs (plusieurs offres combinées) ———
  const prixNum = (o) => (o.periode ? Number(o.prix.replace(/\D/g, '')) * 3 : o.valeur);
  const fcfa = (n) => `${n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;
  const PACKS = [
    { key: 'lancement', nom: 'Pack Lancement', offres: [by.identite, by.site], pourqui: 'Vous lancez ou relancez votre entreprise : une identité professionnelle, puis un site qui la met en valeur et reçoit vos demandes.', ph: 'dirigeante' },
    { key: 'visibilite', nom: 'Pack Visibilité', offres: [by.identite, by.essentiel], pourqui: 'Votre image doit changer et vos réseaux doivent vivre : nouvelle identité, puis 3 mois de publications régulières à vos couleurs.', ph: 'collegues' },
    { key: 'conquete', nom: 'Pack Conquête', offres: [by.site, by.croissance], pourqui: 'Vous voulez des demandes : un site qui convertit, puis 3 mois de publications et de campagnes Meta Ads qui y amènent des visiteurs qualifiés.', ph: 'equipe' },
    { key: 'repositionnement', nom: 'Pack Repositionnement', offres: [by.strategie, by.identite], pourqui: 'Votre offre a évolué et votre marque ne suit plus : un positionnement clair, puis une identité qui l’exprime.', ph: 'reunion' },
  ].map((p) => ({ ...p, valeur: p.offres.reduce((a, o) => a + prixNum(o), 0), titre: `${p.nom} : ${p.offres.map((o) => o.nom).join(' + ')}` }));
  const packLabel = (p) => `${p.nom} (${p.offres.map((o) => o.nom.replace('Offre ', '')).join(' + ')})`;
  FORMS.push({ name: 'Demande de pack', slug: 'demande-pack', list: 'Prospects — offres Kolo', consent: CONSENT,
    success: 'Merci. Votre demande de pack est bien reçue : un membre de l’équipe vous écrit sur WhatsApp aux heures ouvrées.',
    fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'phone', label: 'Téléphone (WhatsApp)' }, { key: 'company', label: 'Entreprise' }, { key: 'pack', label: 'Pack souhaité', required: true, options: PACKS.map(packLabel) }] });
  PAGES.push({ title: 'Packs Kolo', slug: 'packs-kolo',
    seo: { title: 'Packs Kolo : identité, réseaux sociaux, site et publicité combinés | Kolo Brand Studio', description: 'Pack Lancement, Visibilité, Conquête et Repositionnement : deux offres Kolo qui se complètent, un seul interlocuteur, un calendrier coordonné.', image: photo(P.equipe) },
    blocks: [
      { type: 'hero', title: 'Deux offres qui se complètent, un seul interlocuteur.', subtitle: 'Votre identité sert directement vos publications et votre site. Votre site reçoit les visiteurs de vos campagnes. Les packs Kolo coordonnent les deux, avec un calendrier unique.', cta: 'Je demande mon pack', ctaHref: '#form', image: photo(P.equipe, 'webp') },
      { type: 'offers', title: 'Les packs', items: PACKS.map((p) => ({ name: p.nom, price: `dès ${fcfa(p.valeur)}`, period: p.offres.some((o) => o.paliers) ? ' selon la complexité' : '', points: [...p.offres.map((o) => `${o.nom} (${o.prix}${o.periode ? `${o.periode}, 3 mois` : ''})`), p.pourqui], cta: 'Je demande ce pack', href: '#form' })),
        note: 'Le montant d’un pack est la somme des prestations incluses (3 mois pour les offres mensuelles). Pour l’identité, la stratégie, l’audit et le site, ce sont des prix de départ : ils évoluent selon la complexité de votre marque (taille, supports, marchés, pages). Le périmètre, le calendrier et le montant final sont confirmés dans la proposition commerciale. Paiement par Wave, Orange Money, MTN Money ou virement.' },
      { type: 'features', title: 'Pourquoi combiner', items: [
        { title: 'Un seul interlocuteur', text: 'La même équipe suit votre image, vos contenus et vos résultats.' },
        { title: 'Un calendrier coordonné', text: 'Chaque étape prépare la suivante : pas de site sans identité, pas de publicité sans page prête.' },
        { title: 'Des résultats mesurés', text: 'Les indicateurs sont fixés au démarrage et présentés chaque mois, chiffres à l’appui.' }] },
      { type: 'form', formSlug: 'demande-pack', title: 'Demander un pack', cta: 'Envoyer ma demande', consent: CONSENT,
        extra: [{ name: 'company', label: 'Entreprise' }, { name: 'pack', label: 'Pack souhaité', required: true, options: PACKS.map(packLabel) }] },
      { type: 'cta', title: 'Votre combinaison n’est pas dans la liste ?', text: 'L’offre Sur mesure assemble uniquement les pôles et services utiles à vos objectifs.', cta: 'Découvrir l’offre Sur mesure', href: lien('offre-sur-mesure') }] });
  TEMPLATES.push(
    { name: 'Pack — demande reçue', category: 'Transactionnel', transactional: true, subject: 'Votre demande de pack est bien reçue', blocks: [hello,
      txt('Merci pour votre demande : {{event.data.pack}}. Un membre de l’équipe Kolo Brand Studio vous écrit sur WhatsApp, aux heures ouvrées, pour préciser vos objectifs et le calendrier.'),
      txt('Le montant d’un pack est la somme des prestations incluses. Le périmètre, le calendrier et le montant final sont confirmés dans la proposition commerciale.'),
      img('equipe', 'Équipe Kolo Brand Studio'), btn('Choisir un créneau d’échange', URL.rdv), txt(WA_TXT), ...sign] },
    { name: 'Pack — comment nous coordonnons (J+2)', category: 'Relance offre', subject: 'Votre pack : comment les deux offres s’enchaînent', blocks: [hello,
      txt('Un pack Kolo suit un ordre précis : la première offre prépare la seconde. Par exemple, l’identité de marque est livrée avant les premières publications, et le site est en ligne avant les premières campagnes.'),
      txt('Le premier échange (30 minutes) sert à fixer vos objectifs, vos indicateurs et les dates clés.'),
      img('reunion', 'Planification avec Kolo Brand Studio'), btn('Planifier mon échange', URL.rdv), ...sign] },
    { name: 'Pack — on fixe le calendrier ? (J+5)', category: 'Relance offre', subject: '{{contact.first_name|Votre projet}} : on fixe le calendrier ?', blocks: [hello,
      txt('Votre demande de pack est toujours ouverte. Une réponse sur WhatsApp ou un créneau de 30 minutes suffit pour avancer.'),
      txt('Si un seul des deux volets vous intéresse pour l’instant, nous pouvons aussi démarrer par celui-là.'),
      btn('Je choisis un créneau', URL.rdv), txt(WA_TXT), ...sign] });
  WORKFLOWS.push({ name: 'Funnel BOFU — demande de pack : opportunité et relances', trigger: { type: 'form.submitted', filter: { slug: 'demande-pack' } }, allow_reentry: true, steps: [
    ['s1', 'send_email', mail('Pack — demande reçue', true), 's2'], ['s2', 'assign', { admin: true }, 's3'], ['s3', 'add_tag', { tag: 'Pack demandé' }, 'p0'],
    ...PACKS.map((p, i) => [`p${i}`, 'condition', { field: 'event.data.pack', operator: 'eq', value: packLabel(p) }, `d${i}`, i < PACKS.length - 1 ? `p${i + 1}` : 'dx']),
    ...PACKS.map((p, i) => [`d${i}`, 'create_deal', { name: `${p.titre} — {{contact.attributes.company|}} {{contact.first_name}}`, value: p.valeur }, 'k']),
    ['dx', 'create_deal', { name: 'Pack Kolo — {{contact.attributes.company|}} {{contact.first_name}}', value: 0 }, 'k'],
    ['k', 'create_task', { title: 'Pack demandé : écrire à {{contact.first_name}} ({{contact.phone|pas de numéro}}) sur WhatsApp ({{event.data.pack}})', taskType: 'call', dueInHours: 2, priority: 'urgent' }, 'n'],
    ['n', 'notify', { title: 'Demande de pack : {{contact.first_name}} {{contact.last_name}}', body: '{{event.data.pack}} · Entreprise : {{contact.attributes.company|non précisée}}.' }, 'w1'],
    ['w1', 'wait', { days: 2 }, 'c10'], ...stop('c1', 'e1', ['RDV pris', 'Client']), ['e1', 'send_email', mail('Pack — comment nous coordonnons (J+2)'), 'w2'],
    ['w2', 'wait', { days: 3 }, 'c20'], ...stop('c2', 'e2', ['RDV pris', 'Client']), ['e2', 'send_email', mail('Pack — on fixe le calendrier ? (J+5)'), 't2'],
    ['t2', 'create_task', { title: 'Relance téléphonique pack (J+5) : {{contact.first_name}}', taskType: 'follow_up', dueInHours: 24, priority: 'high' }, 'fin'], ['fin', 'end', {}, null]] });
  PACKS.forEach((p, i) => PRODUCTS.push({ name: p.nom, sku: `KOLO-P${i + 1}-${p.key.toUpperCase()}`, category: 'Pack', price: p.valeur, image_url: photo(P[p.ph]),
    ancienne: `${p.offres.map((o) => `${o.nom} (${o.prix}${o.periode ? `${o.periode}, 3 mois` : ''})`).join(' + ')}. ${p.pourqui} Montant : somme des prestations incluses, confirmé dans la proposition commerciale. Page : ${lien('packs-kolo')}`,
    description: `${p.offres.map((o) => `${o.nom} (${o.prix}${o.periode ? `${o.periode}, 3 mois` : ''})`).join(' + ')}. ${p.pourqui} Montant de départ : somme des prestations incluses. Pour l’identité, la stratégie, l’audit et le site, le prix évolue selon la complexité du projet ; montant final confirmé dans la proposition commerciale. Page : ${lien('packs-kolo')}` }));

  // ——— Après la vente : montée en gamme selon l'offre signée ———
  // [offre signée, [[délai en jours, offre proposée, sujet, texte], ...]] — l'opportunité gagnée doit porter le nom de l'offre (c'est le cas des opportunités créées par les formulaires).
  const UP = [
    [by['audit-digital'], [[10, by.strategie, 'Après votre audit : passer du constat au plan', 'Votre audit digital a mis en évidence vos priorités. La stratégie de marque sur 3 mois transforme ces constats en positionnement, en messages et en plan d’action suivi.'],
      [30, by.essentiel, 'Mettre vos recommandations en pratique chaque mois', 'Une partie des recommandations de votre audit concerne vos réseaux sociaux. L’offre Essentiel les applique chaque mois : 20 publications, un calendrier validé avec vous et un reporting.']]],
    [by.identite, [[14, by.essentiel, 'Votre nouvelle identité mérite d’être vue', 'Votre identité est prête. Pour qu’elle devienne familière à vos clients, elle doit apparaître régulièrement : l’offre Essentiel la déploie sur vos réseaux, 20 publications par mois à vos couleurs.'],
      [45, by.site, 'Votre identité, aussi sur votre site', 'Vos prospects vérifient votre sérieux sur votre site avant de vous écrire. Un site vitrine à vos nouvelles couleurs termine le travail commencé avec votre identité.']]],
    [by.strategie, [[21, by.identite, 'Donner une image à votre nouveau positionnement', 'Votre positionnement est clair. L’identité de marque l’exprime visuellement : logo, couleurs et charte cohérents avec votre promesse.'],
      [60, by.croissance, 'Faire connaître votre nouveau message', 'Votre message est prêt. L’offre Croissance le diffuse auprès des bonnes personnes : contenus réguliers et campagnes Meta Ads suivies chaque semaine.']]],
    [by.site, [[14, by.croissance, 'Votre site est en ligne : amenons-y des visiteurs', 'Un site donne des résultats quand il reçoit des visiteurs qualifiés. L’offre Croissance les attire avec des contenus réguliers et des campagnes Meta Ads suivies chaque semaine.']]],
    [by.essentiel, [[60, by.croissance, 'Passer de la visibilité aux demandes', 'Vos réseaux publient régulièrement depuis deux mois. L’étape suivante : des campagnes Meta Ads ciblées, suivies chaque semaine, pour transformer cette visibilité en messages et en demandes.'],
      [100, by.site, 'Une vitrine pour accueillir vos nouveaux prospects', 'Vos publications attirent l’attention. Un site vitrine rassure ceux qui hésitent et reçoit leurs demandes, avec un bouton WhatsApp en un clic.']]],
    [by.croissance, [[60, by.site, 'Vos campagnes méritent une page qui convertit', 'Vos campagnes envoient des visiteurs. Un site pensé pour la conversion transforme davantage de ces visites en demandes de devis.'],
      [120, by['sur-mesure'], 'Aller plus loin, sur plusieurs fronts', 'Après quatre mois, de nouveaux besoins apparaissent souvent : événementiel, communication institutionnelle, fidélisation. L’offre Sur mesure assemble uniquement ce qui sert vos objectifs.']]],
  ];
  for (const [src, steps] of UP) {
    const nm = `Montée en gamme — ${src.nom}`;
    steps.forEach(([, o, sujet, texte]) => TEMPLATES.push({ name: `${nm} → ${o.nom}`, category: 'Montée en gamme', subject: sujet, blocks: [hello,
      txt(texte), txt(`${o.nom} : ${px(o)}. ${o.accroche}`), img(o.ph, o.nom), btn(`Découvrir ${o.nom}`, lien(o.slug)),
      txt('Une question ? Répondez simplement à cet e-mail.'), ...sign] }));
    const wf = [['c', 'condition', { field: 'event.name', operator: 'contains', value: src.nom }, 't', 'fin'], ['t', 'add_tag', { tag: `Client : ${src.nom}` }, 'w0']];
    steps.forEach(([d, o], i) => {
      const prev = i ? steps[i - 1][0] : 0; const nx = i < steps.length - 1 ? `w${i + 1}` : 'fin';
      wf.push([`w${i}`, 'wait', { days: d - prev }, `h${i}`],
        [`h${i}`, 'condition', { field: '', operator: 'has_tag', value: `Client : ${o.nom}` }, nx, `e${i}`],
        [`e${i}`, 'send_email', mail(`${nm} → ${o.nom}`), `k${i}`],
        [`k${i}`, 'create_task', { title: `Montée en gamme : proposer ${o.nom} à {{contact.first_name}} {{contact.last_name}} (client ${src.nom})`, taskType: 'follow_up', dueInHours: 48, priority: 'normal' }, `g${i}`],
        [`g${i}`, 'add_tag', { tag: `Montée en gamme proposée : ${o.nom}` }, nx]);
    });
    wf.push(['fin', 'end', {}, null]);
    WORKFLOWS.push({ name: `Funnel CLIENT — montée en gamme : ${src.nom}`, trigger: { type: 'deal.won' }, allow_reentry: true, steps: wf });
  }
  // Client d'une offre sans montée en gamme automatique (Sur mesure) : marqué aussi, pour le suivi du funnel.
  WORKFLOWS.push({ name: `Funnel CLIENT — montée en gamme : ${by['sur-mesure'].nom}`, trigger: { type: 'deal.won' }, allow_reentry: true, steps: [
    ['c', 'condition', { field: 'event.name', operator: 'contains', value: by['sur-mesure'].nom }, 't', 'fin'], ['t', 'add_tag', { tag: `Client : ${by['sur-mesure'].nom}` }, 'fin'], ['fin', 'end', {}, null]] });

  // Page de liens (bio des réseaux) et page des offres : le test et les packs y figurent.
  const LIENS_EXTRA = [{ label: 'Test de marque en 2 minutes', href: lien('test-de-marque'), ghost: true }, { label: 'Packs Kolo : combiner deux offres', href: lien('packs-kolo'), ghost: true }];
  const NOS_OFFRES_CTA = { type: 'cta', title: 'Plusieurs besoins à la fois ?', text: 'Les packs Kolo combinent deux offres qui se complètent : identité et site, identité et réseaux sociaux, site et publicité, stratégie et identité.', cta: 'Voir les packs Kolo', href: lien('packs-kolo') };
  return { TEMPLATES, FORMS, PAGES, WORKFLOWS, PRODUCTS, PACKS, LIENS_EXTRA, NOS_OFFRES_CTA };
}
