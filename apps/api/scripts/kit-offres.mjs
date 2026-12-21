// Kit « offres » : une landing page, un formulaire, 5 e-mails et un scénario de relances par offre du site
// kolobrandstudio.netlify.app (prix et conditions repris du site), un parcours par secteur, une page de liens
// pour les réseaux sociaux et des campagnes de promotion par offre. Importé par kit-automatisations.mjs.

export function kitOffres(h) {
  const { URL, P, photo, hello, sign, img, btn, btnA, txt, WA_TXT, mail } = h;
  const CONDITIONS = 'Engagement minimum de 3 mois pour les offres mensuelles. Budget publicitaire payé directement par vous, sur votre propre compte publicitaire. Paiement par Wave, Orange Money, MTN Money ou virement, au début de chaque mois.';
  const FAQ_COMMUNE = [
    { q: 'Y a-t-il un engagement ?', a: 'Oui, 3 mois minimum pour les offres mensuelles, afin de laisser le temps de mesurer les résultats. Les prestations ponctuelles (audit, identité, site) n’ont pas d’engagement.' },
    { q: 'Comment payer ?', a: 'Par Wave, Orange Money, MTN Money ou virement, au début de chaque mois.' },
    { q: 'Le budget publicitaire est-il inclus ?', a: 'Non. Il est payé directement par vous, sur votre propre compte publicitaire. Vous gardez le contrôle.' },
    { q: 'En combien de temps voit-on des résultats ?', a: 'Les indicateurs sont fixés avec vous au démarrage : demandes reçues, messages WhatsApp, visites, abonnés. Chaque mois, nous vous présentons les chiffres obtenus, avec leur source et la période mesurée. Les résultats dépendent du secteur, du budget publicitaire et de la régularité des publications : nous ne promettons pas de chiffre d’affaires.' },
  ];
  const METHODE = [
    { title: '1. Diagnostic', text: 'Nous comprenons vos besoins et analysons votre situation : pages, concurrents, image, canaux.' },
    { title: '2. Stratégie', text: 'Une approche adaptée à vos objectifs, validée avec vous avant toute production.' },
    { title: '3. Production', text: 'Création et déploiement : contenus, visuels, campagnes, site, selon l’offre choisie.' },
    { title: '4. Mesure', text: 'Analyse des résultats, reporting et recommandations, chiffres à l’appui.' },
    { title: '5. Fidélisation', text: 'Suivi, optimisation et développement continu de votre marque.' },
  ];
  const SECTEURS = ['PME et entreprises', 'Start-up', 'Restaurants et hôtellerie', 'Immobilier', 'Commerce et distribution', 'Santé et bien-être', 'Institutions et organisations', 'Événementiel', 'Industrie', 'Autre'];
  const lien = (slug) => `${URL.app}/p/${slug}/`;
  // Prestations ponctuelles : prix de départ, le montant final dépend de la complexité (taille, supports, marchés…).
  const SELON = 'selon la complexité de votre projet';
  const px = (o) => (o.paliers ? `${o.prix}, ${SELON}` : `${o.prix}${o.periode}`);
  const NOTE_PRIX = 'Prix de départ. Le montant final dépend de la complexité de votre projet (taille de l’entreprise, nombre de supports, de marchés ou de pages) : il est fixé avec vous dans la proposition commerciale, avant tout démarrage. Paiement par Wave, Orange Money, MTN Money ou virement.';
  const FAQ_PRIX = { q: 'Pourquoi « à partir de » ?', a: 'Parce qu’une marque simple et une marque avec plusieurs gammes, marchés ou supports ne demandent pas le même travail. Le prix de départ correspond au besoin de base. Après un premier échange, nous vous remettons une proposition avec le montant exact, avant tout démarrage.' };

  // ——— Les 7 offres du site ———
  const O = [
    { key: 'essentiel', slug: 'offre-essentiel', nom: 'Offre Essentiel', prix: '250 000 FCFA', periode: ' / mois', valeur: 750000, pole: 'Kolo Communication Studio', ph: 'collegues', ph2: 'equipe', badge: 'La plus choisie',
      accroche: 'Des réseaux sociaux réguliers, professionnels et pilotés pour vous.',
      sous: '20 publications par mois sur 2 à 3 réseaux, un calendrier validé avec vous, un reporting et un appel stratégique. Vous vous concentrez sur votre métier, Kolo fait vivre votre marque.',
      inclus: ['20 publications par mois, sur 2 à 3 réseaux', 'Calendrier éditorial validé avec vous', 'Reporting mensuel des résultats', '1 appel stratégique par mois'],
      pourqui: 'Les entreprises qui publient « quand elles ont le temps », sans ligne éditoriale, et qui veulent une présence régulière et cohérente sans recruter.',
      mois1: 'Semaine 1 : analyse de vos pages et définition de la ligne éditoriale.\nSemaine 2 : calendrier du mois validé avec vous.\nSemaines 3 et 4 : publications régulières, puis premier reporting et appel stratégique.',
      preuve: 'Akiba Boulangerie-Pâtisserie, Sengol Voyage, l’Agence Africaine d’Import-Export (2AIE) : des visuels et publications réguliers pour des entreprises qui devaient rester visibles toute l’année.',
      objection: { q: '« Je peux publier moi-même. »', a: 'Bien sûr. La différence se joue sur la régularité et la cohérence : 20 publications pensées dans un calendrier, avec un objectif pour chacune, et un reporting pour savoir ce qui fonctionne. C’est ce qui aide à transformer des abonnés en demandes.' },
      relais: { titre: 'Pas encore prêt(e) pour un accompagnement mensuel ?', texte: 'Commencez par l’audit gratuit de votre page : un premier regard sur vos visuels, la régularité de vos publications et vos moyens de contact, avec les priorités d’amélioration. Réservé aux 10 premières entreprises du mois.', cta: 'Je demande l’audit gratuit', href: URL.audit } },
    { key: 'croissance', slug: 'offre-croissance', nom: 'Offre Croissance', prix: '400 000 FCFA', periode: ' / mois', valeur: 1200000, pole: 'Kolo Communication Studio et Kolo Digital Marketing', ph: 'equipe', ph2: 'reunion', badge: 'Pour vendre',
      accroche: 'Vos réseaux sociaux et vos publicités Meta, pilotés pour générer des demandes.',
      sous: 'Tout l’Essentiel, plus vos campagnes Meta Ads gérées, un suivi hebdomadaire des résultats et 2 appels stratégiques par mois.',
      inclus: ['Tout le contenu de l’offre Essentiel (20 publications, calendrier, reporting)', 'Campagnes Meta Ads (Facebook et Instagram) gérées', 'Suivi hebdomadaire des résultats', '2 appels stratégiques par mois'],
      pourqui: 'Les entreprises qui veulent plus que de la visibilité : des messages WhatsApp, des demandes de devis et des clients, grâce à la publicité ciblée.',
      mois1: 'Semaine 1 : audit de vos pages et de vos comptes publicitaires, choix des cibles.\nSemaine 2 : calendrier éditorial et premières campagnes Meta Ads.\nSemaines 3 et 4 : optimisation hebdomadaire selon les résultats, puis bilan et 2e appel stratégique.',
      preuve: 'Hôtel Yatchenin (Abidjan et Yamoussoukro), HCS Consulting, DigiTourisme Forum : des marques accompagnées pour leur visibilité, leurs lancements et leurs événements.',
      objection: { q: '« La publicité Facebook, j’ai déjà essayé, ça n’a rien donné. »', a: 'Souvent, le problème vient du ciblage, du message ou de l’absence de suivi. Avec Croissance, les campagnes sont suivies chaque semaine et ajustées selon les chiffres. Et le budget publicitaire reste sur votre compte : vous voyez chaque franc dépensé.' },
      relais: { titre: 'Vous préférez commencer par les réseaux sociaux seuls ?', texte: 'L’offre Essentiel (250 000 FCFA / mois) installe une présence régulière et professionnelle. Vous pourrez ajouter la publicité ensuite, quand votre page sera prête à convertir.', cta: 'Découvrir l’offre Essentiel', href: lien('offre-essentiel') } },
    { key: 'sur-mesure', slug: 'offre-sur-mesure', nom: 'Offre Sur mesure', prix: 'Sur devis', periode: '', valeur: 0, pole: 'Toutes les familles Kolo', ph: 'reunion', ph2: 'dirigeante', badge: 'Sur devis',
      accroche: 'Un accompagnement construit autour de vos objectifs, pas l’inverse.',
      sous: 'Pôles et services choisis selon vos objectifs, volume de contenus et réseaux ajustés, budget publicitaire et canaux définis avec vous, durée d’engagement flexible. Toutes les familles Kolo, combinées selon vos besoins.',
      inclus: ['Pôles et services choisis selon vos objectifs', 'Volume de contenus et réseaux ajustés à votre activité', 'Budget publicitaire et canaux définis avec vous', 'Rythme de suivi et d’appels stratégiques à votre convenance', 'Durée d’engagement flexible, évolutive à tout moment'],
      pourqui: 'Les PME, institutions et organisations aux besoins multiples : branding, communication institutionnelle, événementiel, acquisition, CRM et fidélisation.',
      mois1: 'Étape 1 : audit et diagnostic de votre situation.\nÉtape 2 : proposition commerciale (périmètre, budget, calendrier, conditions).\nÉtape 3 : lancement de la production, puis mesure et ajustements chaque mois.',
      preuve: 'Mairie de Korhogo, Fédération Ivoirienne de Handball (FIHB), Abidjan Métallurgie & Services : institutions, fédérations et industriels accompagnés avec des dispositifs adaptés.',
      objection: { q: '« Mon besoin est trop spécifique. »', a: 'C’est précisément le rôle du sur-mesure. Kolo relie quatre pôles (branding, communication, marketing, développement commercial) : nous assemblons uniquement ce qui sert vos objectifs.' },
      relais: { titre: 'Besoin d’y voir clair avant de vous engager ?', texte: 'L’audit digital complet (à partir de 50 000 FCFA) analyse en profondeur vos pages, vos concurrents et votre publicité, avec des recommandations. Une base solide pour construire votre accompagnement.', cta: 'Découvrir l’audit digital complet', href: lien('audit-digital-complet') } },
    { key: 'audit-digital', slug: 'audit-digital-complet', nom: 'Audit digital complet', prix: 'À partir de 50 000 FCFA', periode: '', valeur: 50000,
      paliers: [
        { title: 'Base : à partir de 50 000 FCFA', text: 'Une page ou un compte principal, deux concurrents directs, pas d’historique publicitaire à analyser.' },
        { title: 'Le prix augmente avec', text: 'Le nombre de pages, réseaux et sites à analyser, le nombre de concurrents étudiés, l’historique de vos campagnes publicitaires et le nombre de marques ou de points de vente.' },
        { title: 'Montant final', text: 'Fixé après un premier échange, dans la proposition commerciale, avant tout démarrage. Vous savez ce que vous payez avant de vous engager.' }], pole: 'Kolo Digital Marketing', ph: 'atelier', ph2: 'echange',
      accroche: 'Sachez exactement ce qui freine votre présence en ligne, et quoi corriger en premier.',
      sous: 'Une analyse approfondie de votre présence digitale : vos pages, vos concurrents, votre publicité. Vous recevez des recommandations claires et priorisées.',
      inclus: ['Analyse de vos pages et réseaux sociaux', 'Analyse de vos concurrents directs', 'Analyse de vos publicités en ligne', 'Recommandations priorisées selon leur effet sur vos ventes', 'Restitution commentée'],
      pourqui: 'Les entreprises qui investissent déjà en communication sans savoir ce qui rapporte, ou qui préparent un nouvel élan commercial.',
      mois1: 'Jour 1 : collecte de vos accès et de vos objectifs.\nJours 2 à 7 : analyse de vos pages, de vos concurrents et de votre publicité.\nRestitution : recommandations priorisées et plan d’action.',
      preuve: 'Les marques qui nous ont fait confiance (industrie, hôtellerie, institutions, sport, voyage) ont toutes commencé par un diagnostic : c’est la première étape de notre méthode.',
      objection: { q: '« Pourquoi payer un audit alors que l’audit de page est gratuit ? »', a: 'L’audit gratuit donne un premier regard sur une page. L’audit digital complet analyse l’ensemble de votre présence, vos concurrents et vos publicités, avec un plan d’action détaillé.' },
      relais: { titre: 'Vous voulez d’abord un premier regard ?', texte: 'L’audit gratuit de votre page est offert aux 10 premières entreprises du mois : visuels, régularité des publications, moyens de contact et priorités d’amélioration.', cta: 'Je demande l’audit gratuit', href: URL.audit } },
    { key: 'identite', slug: 'identite-de-marque', nom: 'Identité de marque', prix: 'À partir de 200 000 FCFA', periode: '', valeur: 200000,
      paliers: [
        { title: 'Base : à partir de 200 000 FCFA', text: 'Une marque, un logo, une palette de couleurs, des typographies et une charte simple, avec les déclinaisons pour vos réseaux sociaux.' },
        { title: 'Le prix augmente avec', text: 'La taille de l’entreprise, le nombre de supports à décliner (documents, signalétique, emballages, véhicules), les sous-marques ou gammes, la création du nom de marque et les délais demandés.' },
        { title: 'Montant final', text: 'Fixé après l’atelier de découverte, dans la proposition commerciale, avant tout démarrage. Vous savez ce que vous payez avant de vous engager.' }], pole: 'Kolo Brand Identity', ph: 'dirigeante', ph2: 'atelier',
      accroche: 'Une marque identifiable, cohérente et différenciante.',
      sous: 'Logo, couleurs et charte graphique : une identité qui inspire confiance au premier regard et reste reconnaissable sur tous vos supports.',
      inclus: ['Logo et système graphique', 'Palette de couleurs et typographies', 'Charte graphique (règles d’utilisation)', 'Déclinaisons pour vos réseaux sociaux et supports'],
      pourqui: 'Les entreprises qui se lancent, qui ont un logo « fait vite » ou une image qui ne reflète plus leur niveau de service.',
      mois1: 'Étape 1 : atelier de découverte (valeurs, cibles, concurrents).\nÉtape 2 : pistes créatives et choix de la direction.\nÉtape 3 : finalisation du logo, des couleurs et de la charte, puis remise des fichiers.',
      preuve: 'Kolo Brand Identity conçoit des identités et des systèmes graphiques pour des PME, des start-up et des institutions en Côte d’Ivoire.',
      objection: { q: '« Un logo, c’est un logo. »', a: 'Un logo seul ne suffit pas : sans règles de couleurs, de typographies et d’usage, chaque support part dans une direction différente. La charte garantit une image cohérente, donc mémorisable.' },
      relais: { titre: 'Et pour faire vivre votre nouvelle identité ?', texte: 'Une fois votre identité prête, l’offre Essentiel la déploie sur vos réseaux sociaux : 20 publications par mois, cohérentes avec votre charte.', cta: 'Découvrir l’offre Essentiel', href: lien('offre-essentiel') } },
    { key: 'strategie', slug: 'strategie-de-marque', nom: 'Stratégie de marque sur 3 mois', prix: 'À partir de 300 000 FCFA', periode: '', valeur: 300000,
      paliers: [
        { title: 'Base : à partir de 300 000 FCFA', text: 'Une marque, une offre principale, un marché, et un plan d’action sur 3 mois avec suivi.' },
        { title: 'Le prix augmente avec', text: 'La taille de l’organisation, le nombre d’offres, de cibles et de marchés, le nombre d’entretiens (dirigeants, équipes, clients), l’architecture de marque (plusieurs marques ou filiales) et un repositionnement complet.' },
        { title: 'Montant final', text: 'Fixé après le diagnostic, dans la proposition commerciale, avant tout démarrage. Vous savez ce que vous payez avant de vous engager.' }], pole: 'Kolo Brand Identity', ph: 'reunion', ph2: 'collegues',
      accroche: 'Un positionnement clair, un message fort, un plan pour les 3 prochains mois.',
      sous: 'Stratégie de marque et positionnement, plateforme de marque, architecture et message : en 3 mois, votre marque sait qui elle sert, ce qu’elle promet et comment le dire.',
      inclus: ['Stratégie de marque et positionnement', 'Plateforme de marque (mission, promesse, valeurs, ton)', 'Architecture de marque et messages clés', 'Plan d’action sur 3 mois et suivi'],
      pourqui: 'Les dirigeants dont l’offre est solide mais mal comprise, et les entreprises qui se repositionnent ou préparent un rebranding.',
      mois1: 'Mois 1 : diagnostic, entretiens et positionnement.\nMois 2 : plateforme de marque et messages clés.\nMois 3 : déploiement, outils et mesure des premiers effets.',
      preuve: 'Kolo relie stratégie, branding, communication et croissance commerciale : la stratégie de marque est le socle de tous nos accompagnements.',
      objection: { q: '« On n’a pas le temps de faire de la stratégie, on doit vendre. »', a: 'Justement : un positionnement clair fait vendre plus vite, parce que vos prospects comprennent immédiatement pourquoi vous choisir. En trois mois, vous obtenez des messages clairs, réutilisables dans toutes vos communications.' },
      relais: { titre: 'Vous voulez commencer par l’image ?', texte: 'L’identité de marque (logo, couleurs, charte, à partir de 200 000 FCFA selon la complexité) est souvent la première étape visible d’une stratégie de marque.', cta: 'Découvrir l’identité de marque', href: lien('identite-de-marque') } },
    { key: 'site', slug: 'site-vitrine', nom: 'Site vitrine professionnel', prix: 'À partir de 400 000 FCFA', periode: '', valeur: 400000,
      paliers: [
        { title: 'Base : à partir de 400 000 FCFA', text: 'Un site vitrine de quelques pages (accueil, offres, réalisations, contact), adapté au téléphone, avec bouton WhatsApp et formulaire.' },
        { title: 'Le prix augmente avec', text: 'Le nombre de pages, les langues, la rédaction des contenus, les fonctions spéciales (réservation, catalogue, espace membres) et les délais demandés.' },
        { title: 'Montant final', text: 'Fixé après la définition de la structure, dans la proposition commerciale, avant tout démarrage. Vous savez ce que vous payez avant de vous engager.' }], pole: 'Kolo Growth Partners', ph: 'echange', ph2: 'equipe',
      accroche: 'Un site qui transforme vos visiteurs en demandes de devis.',
      sous: 'Un site vitrine professionnel, rapide, lisible sur téléphone et pensé pour la conversion : vos offres, vos preuves, et un contact WhatsApp en un clic.',
      inclus: ['Site vitrine professionnel, adapté au téléphone', 'Pages offres, réalisations et contact', 'Bouton WhatsApp et formulaire de demande', 'Bases du référencement (SEO) et mesure des visites'],
      pourqui: 'Les entreprises qui n’ont pas de site, ou un site qui ne génère aucune demande, et qui veulent une vitrine crédible pour leurs prospects et partenaires.',
      mois1: 'Étape 1 : structure du site et contenus à réunir.\nÉtape 2 : maquette et validation.\nÉtape 3 : intégration, tests sur téléphone, mise en ligne et suivi des premières demandes.',
      preuve: 'Kolo Growth Partners conçoit des landing pages et sites commerciaux reliés au tunnel de vente : chaque page mène vers une prise de contact.',
      objection: { q: '« Mes clients me trouvent sur Facebook, pas besoin de site. »', a: 'Les réseaux sociaux attirent, le site rassure. Un prospect qui hésite, un partenaire ou une institution vérifient votre sérieux sur votre site : c’est votre vitrine permanente.' },
      relais: { titre: 'Un site, et ensuite du trafic ?', texte: 'L’offre Croissance (400 000 FCFA / mois) attire des visiteurs qualifiés avec Meta Ads et des contenus réguliers, suivis chaque semaine.', cta: 'Découvrir l’offre Croissance', href: lien('offre-croissance') } },
  ];

  const TEMPLATES = [];
  const FORMS = [];
  const PAGES = [];
  const WORKFLOWS = [];
  const CAMPAIGNS = [];
  const LISTE = 'Prospects — offres Kolo';
  const LISTS = [[LISTE, 'Contacts ayant demandé une offre précise sur une page Kolo (consentement donné sur le formulaire).']];

  for (const o of O) {
    const page = lien(o.slug);
    const t = (s) => `${o.nom} — ${s}`;
    TEMPLATES.push(
      { name: t('demande reçue (J0)'), category: 'Transactionnel', transactional: true, subject: `Votre demande « ${o.nom} » est bien reçue`, blocks: [hello,
        txt(`Merci pour votre intérêt pour ${o.nom} (${px(o)}). Un membre de l’équipe Kolo Brand Studio vous écrit sur WhatsApp, aux heures ouvrées, pour préciser vos objectifs.`),
        img(o.ph, `${o.nom}, Kolo Brand Studio`),
        txt(`Ce qui est inclus :\n• ${o.inclus.join('\n• ')}`),
        txt(`Pôle en charge : ${o.pole}.${o.periode ? ' Le périmètre et les montants sont confirmés dans la proposition commerciale.' : o.paliers ? ` ${NOTE_PRIX.split(' Paiement')[0]}` : ''}`),
        btn('Choisir un créneau d’échange', URL.rdv), txt(WA_TXT), ...sign] },
      { name: t('comment ça se passe (J+1)'), category: 'Relance offre', subject: `${o.nom} : comment nous démarrons`, blocks: [hello,
        txt(`Hier, vous avez demandé ${o.nom}. Voici comment nous démarrons :`),
        txt(o.mois1), img(o.ph2, `Équipe Kolo au travail sur ${o.nom}`),
        txt(`Pour qui ? ${o.pourqui}`),
        btn('Planifier mon échange', URL.rdv), txt('Une question ? Répondez à cet e-mail.'), ...sign] },
      { name: t('ils nous ont fait confiance (J+2)'), category: 'Relance offre', subject: 'Ce que nous avons réalisé pour des entreprises comme la vôtre', blocks: [hello,
        txt(o.preuve),
        txt('AMS, 2AIE, DigiTourisme Forum, Hôtel Yatchenin, HCS Consulting, Akiba, Sengol Voyage, FIHB, Mairie de Korhogo : industrie, hôtellerie, voyage, sport, institutions. Chaque marque avait un objectif différent, et une stratégie construite pour elle.'),
        img('collegues', 'Réalisations Kolo Brand Studio'),
        txt(`Nos réalisations sont présentées sur notre site : ${URL.site}`),
        txt(`${o.nom} : ${px(o)}.`), btn(`Je démarre avec ${o.nom}`, page), ...sign] },
      { name: t('vos questions (J+4)'), category: 'Relance offre', subject: `${o.nom} : les réponses à vos questions`, blocks: [hello,
        txt('Avant de démarrer, nos clients nous posent souvent les mêmes questions. Voici nos réponses.'),
        txt(`${o.objection.q}\n${o.objection.a}`),
        txt(FAQ_COMMUNE.map((f) => `${f.q}\n${f.a}`).join('\n\n')),
        img('reunion', 'Échange avec un conseiller Kolo'), btn('Réserver un échange de 30 minutes', URL.rdv), txt(WA_TXT), ...sign] },
      { name: t('dernière relance et alternative (J+7)'), category: 'Relance offre', subject: `{{contact.first_name|Votre projet}} : on avance ensemble ?`, blocks: [hello,
        txt(`Il y a une semaine, vous vous êtes intéressé(e) à ${o.nom}. C’est notre dernier message à ce sujet.`),
        txt(`Si le moment est le bon : ${px(o)}, et un premier échange pour cadrer vos objectifs.`), btn('Je confirme mon intérêt', URL.rdv),
        img('echange', 'Conseiller Kolo disponible'),
        txt(`${o.relais.titre}\n${o.relais.texte}\n${o.relais.cta} : ${o.relais.href}`), ...sign] },
    );
    FORMS.push({ name: `Demande — ${o.nom}`, slug: `demande-${o.key}`, list: LISTE, consent: 'J’accepte que Kolo Brand Studio me recontacte au sujet de ma demande (e-mail et WhatsApp).', success: `Merci ! Votre demande pour ${o.nom} est bien reçue : un e-mail de confirmation arrive dans la minute et nous vous écrivons sur WhatsApp.`,
      fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'phone', label: 'Téléphone (WhatsApp)' }, { key: 'company', label: 'Entreprise' }, { key: 'sector', label: 'Secteur' }, { key: 'need', label: 'Message' }] });
    PAGES.push({ title: o.nom, slug: o.slug, seo: { title: `${o.nom} — ${o.prix}${o.periode} | Kolo Brand Studio`, description: `${o.accroche} ${o.sous}`.slice(0, 300), image: photo(P[o.ph]) }, blocks: [
      { type: 'hero', title: o.accroche, subtitle: `${o.nom} · ${px(o)}. ${o.sous}`, cta: 'Je demande cette offre', ctaHref: '#form', image: photo(P[o.ph], 'webp') },
      { type: 'offers', title: 'Ce qui est inclus', items: [{ name: o.nom, price: o.prix, period: o.paliers ? ' selon la complexité' : o.periode, badge: o.badge, points: o.inclus, cta: 'Je demande cette offre', href: '#form' }], note: o.periode ? CONDITIONS : o.paliers ? NOTE_PRIX : 'Paiement par Wave, Orange Money, MTN Money ou virement.' },
      ...(o.paliers ? [{ type: 'features', title: 'Comment le prix est fixé', items: o.paliers }] : []),
      { type: 'text', title: 'Pour qui ?', text: o.pourqui },
      { type: 'features', title: 'Comment ça se passe', items: METHODE },
      { type: 'image', url: photo(P[o.ph2], 'webp'), alt: `Équipe Kolo Brand Studio, ${o.nom}` },
      { type: 'text', title: 'Ils nous ont fait confiance', text: `${o.preuve}\nAMS · 2AIE · DigiTourisme Forum · Hôtel Yatchenin · HCS Consulting · Akiba · Sengol Voyage · FIHB · Mairie de Korhogo` },
      { type: 'faq', items: [{ q: o.objection.q, a: o.objection.a }, ...(o.paliers ? [FAQ_PRIX] : []), ...FAQ_COMMUNE] },
      { type: 'form', formSlug: `demande-${o.key}`, title: `Demander ${o.nom}`, cta: 'Envoyer ma demande', consent: 'J’accepte que Kolo Brand Studio me recontacte au sujet de ma demande (e-mail et WhatsApp).', extra: [{ name: 'company', label: 'Entreprise', required: true }, { name: 'sector', label: 'Secteur d’activité', options: SECTEURS }, { name: 'need', label: 'Votre objectif principal (facultatif)' }] },
      { type: 'cta', title: o.relais.titre, text: o.relais.texte, cta: o.relais.cta, href: o.relais.href }] });
    const stop = (k, next) => [[`${k}a`, 'condition', { field: '', operator: 'has_tag', value: 'RDV pris' }, 'fin', `${k}b`], [`${k}b`, 'condition', { field: '', operator: 'has_tag', value: 'Client' }, 'fin', next]];
    WORKFLOWS.push({ name: `${o.nom} — accueil et relances J0, J+1, J+2, J+4, J+7`, trigger: { type: 'form.submitted', filter: { slug: `demande-${o.key}` } }, steps: [
      ['s1', 'send_email', mail(t('demande reçue (J0)'), true), 's2'], ['s2', 'assign', { admin: true }, 's3'], ['s3', 'add_tag', { tag: `Intérêt : ${o.nom}` }, 's4'],
      ['s4', 'create_deal', { name: `${o.nom} — {{contact.attributes.company|}} {{contact.first_name}}`, value: o.valeur }, 's5'],
      ['s5', 'create_task', { title: `Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande ${o.nom}`, taskType: 'call', dueInHours: 2, priority: 'urgent' }, 's6'],
      ['s6', 'notify', { title: `Demande ${o.nom} : {{contact.first_name}} {{contact.last_name}}`, body: 'Entreprise : {{contact.attributes.company|non précisée}} · Secteur : {{contact.attributes.sector|non précisé}} · Source : {{contact.attributes.source_reseau|lien direct}}.' }, 'w1'],
      ['w1', 'wait', { days: 1 }, 'c1a'], ...stop('c1', 'e1'), ['e1', 'send_email', mail(t('comment ça se passe (J+1)')), 'w2'],
      ['w2', 'wait', { days: 1 }, 'c2a'], ...stop('c2', 'e2'), ['e2', 'send_email', mail(t('ils nous ont fait confiance (J+2)')), 'w3'],
      ['w3', 'wait', { days: 2 }, 'c3a'], ...stop('c3', 'e3'), ['e3', 'send_email', mail(t('vos questions (J+4)')), 't3'],
      ['t3', 'create_task', { title: `Relance téléphonique : {{contact.first_name}} (${o.nom}, J+4)`, taskType: 'follow_up', dueInHours: 24, priority: 'high' }, 'w4'],
      ['w4', 'wait', { days: 3 }, 'c4a'], ...stop('c4', 'e4'), ['e4', 'send_email', mail(t('dernière relance et alternative (J+7)')), 'g'],
      ['g', 'add_tag', { tag: 'Séquence offre terminée' }, 'fin'], ['fin', 'end', {}, null]] });
  }

  // ——— Parcours par secteur ———
  const S = [
    ['PME et entreprises', 'Structuration et croissance', 'Une PME grandit quand sa marque suit : une image professionnelle, un message clair et un suivi commercial rigoureux. C’est souvent là que tout se joue face aux grands comptes.', 'offre-croissance'],
    ['Start-up', 'Positionnement et acquisition', 'Une start-up doit convaincre vite : un positionnement net, une identité crédible et des premiers clients acquis en ligne. Chaque franc compte, chaque message aussi.', 'strategie-de-marque'],
    ['Restaurants et hôtellerie', 'Image, visibilité et fréquentation', 'Vos clients choisissent avec les yeux : photos de plats, ambiance, avis et réponses rapides sur WhatsApp. Hôtel Yatchenin et Akiba ont misé sur des visuels réguliers et soignés.', 'offre-essentiel'],
    ['Immobilier', 'Notoriété et génération de prospects', 'En immobilier, la confiance précède la visite. Une marque solide et des campagnes ciblées génèrent des prospects qualifiés, pas seulement des « j’aime ».', 'offre-croissance'],
    ['Commerce et distribution', 'Communication et ventes', 'Promotions, nouveautés, disponibilité : votre communication doit faire venir en boutique et vendre en ligne. Des publications régulières et des campagnes ciblées y contribuent directement.', 'offre-croissance'],
    ['Santé et bien-être', 'Réputation et visibilité', 'Dans la santé et le bien-être, la réputation compte beaucoup : un discours rassurant, des contenus utiles et une image irréprochable font la différence.', 'offre-essentiel'],
    ['Institutions et organisations', 'Communication et influence', 'Une institution doit informer, mobiliser et rassurer. La Mairie de Korhogo et la FIHB nous ont confié leur communication : actualités, cérémonies, campagnes et grands rendez-vous.', 'offre-sur-mesure'],
    ['Événementiel', 'Image, promotion et mobilisation', 'Un événement réussi se joue avant le jour J : affiche, annonces, intervenants, rappels. Pour DigiTourisme Forum, nous avons accompagné toute la communication de la 1re édition.', 'offre-sur-mesure'],
    ['Industrie', 'Structuration et croissance institutionnelle', 'Les industriels gagnent des marchés avec une image à la hauteur de leur savoir-faire. Pour AMS, nous montrons chantiers, structures et expertise technique.', 'identite-de-marque'],
  ];
  const nomO = Object.fromEntries(O.map((o) => [o.slug, o.nom]));
  const secSteps = [];
  S.forEach(([sec, enjeu, texte, offre], i) => {
    TEMPLATES.push({ name: `Secteur — ${sec}`, category: 'Transactionnel', transactional: true, subject: `${sec} : votre diagnostic Kolo commence`, blocks: [hello,
      txt(`Merci. Votre demande de diagnostic pour le secteur « ${sec} » est bien reçue. L’enjeu principal de votre secteur : ${enjeu.toLowerCase()}.`),
      txt(texte), img(['atelier', 'equipe', 'reunion', 'dirigeante', 'echange', 'collegues'][i % 6], `Kolo Brand Studio, secteur ${sec}`),
      txt(`Première étape : l’audit gratuit de votre présence en ligne, réservé aux 10 premières entreprises du mois. Vous nous envoyez le lien de votre page, nous l’analysons, puis nous vous présentons vos priorités en 30 minutes. Sans engagement.`),
      btnA('Je réserve mon audit gratuit', URL.rdv),
      txt(`L’offre souvent adaptée à votre secteur pour la suite : ${nomO[offre]}, détaillée ici : ${lien(offre)}`), txt(WA_TXT), ...sign] });
    secSteps.push([`q${i}`, 'condition', { field: 'attributes.sector', operator: 'eq', value: sec }, `m${i}`, i < S.length - 1 ? `q${i + 1}` : 'mx'], [`m${i}`, 'send_email', mail(`Secteur — ${sec}`, true), 'tag']);
  });
  TEMPLATES.push({ name: 'Secteur — autre activité', category: 'Transactionnel', transactional: true, subject: 'Votre diagnostic Kolo commence', blocks: [hello,
    txt('Merci. Votre demande de diagnostic est bien reçue. Quel que soit votre secteur, la même question se pose : votre marque est-elle vue, et surtout choisie ?'),
    img('atelier', 'Diagnostic de marque Kolo'), txt('Première étape : l’audit gratuit de votre présence en ligne, réservé aux 10 premières entreprises du mois. Vous nous envoyez le lien de votre page, nous l’analysons, puis nous vous présentons vos priorités en 30 minutes. Sans engagement.'), btnA('Je réserve mon audit gratuit', URL.rdv), txt(WA_TXT), ...sign] });
  FORMS.push({ name: 'Diagnostic par secteur', slug: 'diagnostic-secteur', list: LISTE, consent: 'J’accepte que Kolo Brand Studio me recontacte au sujet de ma demande (e-mail et WhatsApp).', success: 'Merci ! Votre diagnostic sectoriel arrive dans votre boîte e-mail dans la minute.',
    fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'sector', label: 'Secteur', required: true }] });
  PAGES.push({ title: 'Kolo pour votre secteur', slug: 'votre-secteur', seo: { title: 'Une stratégie de marque pour votre secteur — Kolo Brand Studio', description: 'PME, start-up, hôtellerie, immobilier, commerce, santé, institutions, événementiel, industrie : un diagnostic adapté à votre secteur et un audit gratuit.', image: photo(P.equipe) }, blocks: [
    { type: 'hero', title: 'Chaque secteur a ses codes. Votre marque aussi.', subtitle: 'Indiquez votre secteur : vous recevez un diagnostic adapté à vos enjeux, et une place pour l’audit gratuit du mois.', cta: 'Recevoir mon diagnostic', ctaHref: '#form', image: photo(P.equipe, 'webp') },
    { type: 'features', title: 'Kolo accompagne les entreprises qui veulent être vues et choisies', items: S.map(([sec, enjeu]) => ({ title: sec, text: enjeu })) },
    { type: 'form', formSlug: 'diagnostic-secteur', title: 'Recevoir mon diagnostic sectoriel', cta: 'Recevoir mon diagnostic', consent: 'J’accepte que Kolo Brand Studio me recontacte au sujet de ma demande (e-mail et WhatsApp).', extra: [{ name: 'company', label: 'Entreprise', required: true }, { name: 'sector', label: 'Secteur d’activité', options: SECTEURS, required: true }] }] });
  WORKFLOWS.push({ name: 'Diagnostic par secteur — e-mail adapté et relances audit', trigger: { type: 'form.submitted', filter: { slug: 'diagnostic-secteur' } }, steps: [
    ...secSteps, ['mx', 'send_email', mail('Secteur — autre activité', true), 'tag'],
    ['tag', 'add_tag', { tag: 'Diagnostic sectoriel' }, 'as'], ['as', 'assign', { admin: true }, 'tk'],
    ['tk', 'create_task', { title: 'Diagnostic sectoriel : écrire à {{contact.first_name}} ({{contact.attributes.sector|secteur ?}}) sur WhatsApp', taskType: 'call', dueInHours: 4, priority: 'high' }, 'w1'],
    ['w1', 'wait', { days: 2 }, 'c1'], ['c1', 'condition', { field: '', operator: 'has_tag', value: 'RDV pris' }, 'fin', 'e1'], ['e1', 'send_email', mail('Audit — choisissez votre créneau (J+2)'), 'w2'],
    ['w2', 'wait', { days: 3 }, 'c2'], ['c2', 'condition', { field: '', operator: 'has_tag', value: 'RDV pris' }, 'fin', 'e2'], ['e2', 'send_email', mail('Audit — dernières places du mois (J+5)'), 'fin'], ['fin', 'end', {}, null]] });

  // ——— Mot-clé AUDIT envoyé sur WhatsApp (CTA des publications du calendrier éditorial) ———
  WORKFLOWS.push({ name: 'WhatsApp : mot-clé AUDIT, réponse immédiate et suivi', trigger: { type: 'whatsapp.received', filter: { keyword: 'AUDIT' } }, steps: [
    ['r', 'send_whatsapp', { text: 'Bonjour {{contact.first_name|}}, merci pour votre message. Votre demande d’audit gratuit est bien reçue.\n\nPour le préparer, envoyez-nous ici :\n1. le lien de votre page Facebook, Instagram ou de votre site ;\n2. votre secteur d’activité ;\n3. ce que vous voulez obtenir cette année.\n\nLes 10 places du mois sont attribuées dans l’ordre d’arrivée. Nous vous confirmons la vôtre et vous envoyons vos priorités.\n\nL’équipe Kolo Brand Studio' }, 'a'],
    ['a', 'assign', { admin: true }, 't1'], ['t1', 'add_tag', { tag: 'Audit demandé' }, 't2'], ['t2', 'add_tag', { tag: 'Source : WhatsApp AUDIT' }, 'd'],
    ['d', 'create_deal', { name: 'Audit gratuit WhatsApp : {{contact.first_name|}} {{contact.phone|}}', value: 0 }, 'k'],
    ['k', 'create_task', { title: 'AUDIT reçu sur WhatsApp ({{contact.phone|}}) : confirmer la place du mois et répondre', taskType: 'call', dueInHours: 2, priority: 'urgent' }, 'n'],
    ['n', 'notify', { title: 'AUDIT reçu sur WhatsApp : {{contact.first_name|nouveau contact}}', body: 'Message reçu : « {{event.text}} ». Une réponse automatique est partie, une tâche vous attend.' }, 'w1'],
    ['w1', 'wait', { days: 2 }, 'c1'], ['c1', 'condition', { field: '', operator: 'has_tag', value: 'RDV pris' }, 'fin', 'k2'],
    ['k2', 'create_task', { title: 'Relance audit (J+2) : {{contact.first_name|ce contact}} n’a pas encore de rendez-vous', taskType: 'follow_up', dueInHours: 24, priority: 'high' }, 'fin'],
    ['fin', 'end', {}, null]] });

  // ——— Page de liens pour les réseaux sociaux (lien en bio) ———
  PAGES.push({ title: 'Kolo Brand Studio — liens', slug: 'kolo-liens', seo: { title: 'Kolo Brand Studio — Votre marque, visible et rentable', description: 'Audit gratuit, offres Essentiel et Croissance, identité de marque, site vitrine, lettre stratégique : tous les liens de Kolo Brand Studio.', image: photo(P.collegues) }, blocks: [
    { type: 'hero', title: 'Kolo Brand Studio', subtitle: 'Votre marque, visible et rentable. Studio de développement des marques et de croissance commerciale, à Abidjan.', image: photo(P.collegues, 'webp') },
    // Lien unique (bio des réseaux, WhatsApp) : toutes les offres et tous les formulaires, rangés par étape.
    { type: 'links', title: 'Commencer gratuitement', items: [
      { label: 'Audit gratuit de ma page (10 places / mois)', href: URL.audit },
      { label: 'Réserver mon audit dans l’agenda', href: URL.rdv, ghost: true },
      { label: 'Diagnostic pour mon secteur', href: lien('votre-secteur'), ghost: true },
    ] },
    { type: 'links', title: 'Formules mensuelles', items: [
      { label: 'Offre Essentiel : 250 000 FCFA / mois', href: lien('offre-essentiel'), ghost: true },
      { label: 'Offre Croissance : 400 000 FCFA / mois', href: lien('offre-croissance'), ghost: true },
      { label: 'Offre Sur mesure : sur devis', href: lien('offre-sur-mesure'), ghost: true },
      { label: 'Comparer toutes les offres', href: URL.offres, ghost: true },
    ] },
    { type: 'links', title: 'Prestations ponctuelles (prix selon la complexité)', items: [
      { label: 'Audit digital complet : dès 50 000 FCFA', href: lien('audit-digital-complet'), ghost: true },
      { label: 'Identité de marque : dès 200 000 FCFA', href: lien('identite-de-marque'), ghost: true },
      { label: 'Stratégie de marque 3 mois : dès 300 000 FCFA', href: lien('strategie-de-marque'), ghost: true },
      { label: 'Site vitrine : dès 400 000 FCFA', href: lien('site-vitrine'), ghost: true },
    ] },
    { type: 'links', title: 'Clients Kolo', items: [
      { label: 'Club Partenaires : mes points', href: lien('club-kolo'), ghost: true },
      { label: 'Recommander une entreprise', href: lien('recommander'), ghost: true },
      { label: 'Donner mon avis', href: lien('votre-avis'), ghost: true },
    ] },
    { type: 'links', title: 'Rester en contact', items: [
      { label: 'Recevoir la lettre Le Regard Stratégique', href: URL.lettre, ghost: true },
      { label: 'Écrire sur WhatsApp', href: URL.wa },
    ] }] });

  // Page « Nos accompagnements » : remplacée par les vraies offres et les vrais prix du site (seulement si elle n'a pas été modifiée depuis).
  const NOS_OFFRES = [
    { type: 'hero', title: 'Votre marque, visible et rentable.', subtitle: 'Trois formules mensuelles et des prestations ponctuelles. Les prix de départ sont affichés ; pour les prestations ponctuelles, le montant final dépend de la complexité de votre projet et il est fixé avec vous avant tout démarrage. Quatre pôles, une seule stratégie : branding, communication, marketing et développement commercial.', cta: 'Demander un devis', ctaHref: '#form', image: photo(P.reunion, 'webp') },
    { type: 'offers', title: 'Formules mensuelles', items: O.slice(0, 3).map((o) => ({ name: o.nom.replace('Offre ', ''), price: o.prix, period: o.periode, badge: o.badge, points: o.inclus.slice(0, 4), cta: 'Voir le détail', href: lien(o.slug) })), note: CONDITIONS },
    { type: 'offers', title: 'Prestations ponctuelles', items: O.slice(3).map((o) => ({ name: o.nom, price: o.prix, period: ' selon la complexité', points: o.inclus.slice(0, 3), cta: 'Voir le détail', href: lien(o.slug) })), note: NOTE_PRIX },
    { type: 'features', title: 'Comment ça marche', items: METHODE },
    { type: 'image', url: photo(P.dirigeante, 'webp'), alt: 'Dirigeante accompagnée par Kolo Brand Studio' },
    { type: 'faq', items: FAQ_COMMUNE },
    { type: 'form', formSlug: 'demande-devis', title: 'Parlons de votre projet', cta: 'Envoyer ma demande', extra: [{ name: 'company', label: 'Entreprise', required: true }, { name: 'sector', label: 'Secteur d’activité', options: SECTEURS }, { name: 'need', label: 'Ce dont vous avez besoin', options: ['Audit gratuit de ma page', 'Offre Essentiel (250 000 FCFA par mois)', 'Offre Croissance (400 000 FCFA par mois)', 'Offre Sur mesure', 'Audit digital complet', 'Identité de marque', 'Stratégie de marque sur 3 mois', 'Site vitrine', 'Je ne sais pas encore, conseillez-moi'] }, { name: 'budget', label: 'Budget envisagé', options: ['Moins de 250 000 FCFA', '250 000 à 500 000 FCFA', '500 000 FCFA à 1,5 M FCFA', 'Plus de 1,5 M FCFA', 'À définir ensemble'] }] }];

  // ——— Campagnes de promotion par offre (9 h, heure d'Abidjan) : lettre + prospects des offres ———
  const camp = (at, o, subject, intro) => ({ name: `Promo — ${o.nom}`, at, subject, lists: ['Newsletter — Le Regard Stratégique', LISTE], blocks: [hello, txt(intro), img(o.ph, o.nom),
    txt(`${o.nom} · ${px(o)}\n• ${o.inclus.join('\n• ')}`), btn('Je découvre l’offre', lien(o.slug)), txt(`${o.relais.titre} ${o.relais.texte}\n${o.relais.cta} : ${o.relais.href}`), txt(WA_TXT), ...sign] });
  const by = Object.fromEntries(O.map((o) => [o.key, o]));
  CAMPAIGNS.push(
    camp('2027-01-13T09:00:00Z', by.essentiel, 'Vos réseaux sociaux enfin réguliers en 2027', 'Bonne résolution 2027 : publier régulièrement, avec une ligne claire, sans y passer vos soirées. C’est exactement ce que fait l’offre Essentiel.'),
    camp('2027-01-20T09:00:00Z', by.site, 'Votre site vitrine prêt pour vos prospects de 2027', 'Vos prospects vérifient votre sérieux en ligne avant de vous appeler. Votre site les rassure-t-il, ou les fait-il partir ?'),
    camp('2027-01-27T09:00:00Z', by.identite, 'Votre logo reflète-t-il encore votre niveau de service ?', 'Une identité « faite vite » au lancement finit par freiner une entreprise qui a grandi. Logo, couleurs, charte : une image qui inspire confiance au premier regard.'),
    camp('2027-02-10T09:00:00Z', by.croissance, 'Meta Ads suivies chaque semaine pour générer des demandes', 'Être visible ne suffit pas : il faut que les bonnes personnes vous écrivent. L’offre Croissance associe contenus réguliers et campagnes Meta Ads suivies chaque semaine.'),
    camp('2027-02-17T09:00:00Z', by.strategie, 'Votre offre est solide. Est-elle bien comprise ?', 'Quand une offre de qualité vend mal, le problème est souvent le positionnement. En 3 mois, nous clarifions qui vous servez, ce que vous promettez et comment le dire.'),
    camp('2027-02-24T09:00:00Z', by['audit-digital'], 'Savez-vous ce que vous rapporte votre communication ?', 'Vous publiez, vous faites peut-être de la publicité. Savez-vous ce qui rapporte vraiment ? L’audit digital complet analyse vos pages, vos concurrents et vos publicités.'),
    camp('2027-03-10T09:00:00Z', by['sur-mesure'], 'Un accompagnement construit autour de vos objectifs', 'Institutions, fédérations, PME aux besoins multiples : quand aucune formule ne vous ressemble, nous assemblons les pôles Kolo selon vos objectifs.'),
  );

  // ——— Catalogue produits : une fiche par offre, reprise dans les devis ———
  const PRODUCTS = O.map((o, i) => {
    const mensuelle = !!o.periode;
    const prix = mensuelle ? Number(o.prix.replace(/\D/g, '')) : o.valeur;
    const condition = mensuelle
      ? `Prix mensuel. ${CONDITIONS}`
      : prix ? `Prix de départ : ${o.prix.toLowerCase()}, ${SELON}.\n${o.paliers.map((x) => `${x.title} : ${x.text}`).join('\n')}\nPaiement par Wave, Orange Money, MTN Money ou virement.`
        : 'Sur devis : périmètre et montant confirmés dans la proposition commerciale.';
    const ancienne = !mensuelle && prix ? `${o.pole}.\n• ${o.inclus.join('\n• ')}\nPrix de départ : ${o.prix.toLowerCase()}. Montant final confirmé dans la proposition commerciale. Paiement par Wave, Orange Money, MTN Money ou virement.\nPage de l’offre : ${lien(o.slug)}` : null;
    return { ancienne, name: o.nom, sku: `KOLO-${String(i + 1).padStart(2, '0')}-${o.key.toUpperCase()}`, category: mensuelle || !prix ? 'Formule mensuelle' : 'Prestation ponctuelle', price: prix,
      description: `${o.pole}.\n• ${o.inclus.join('\n• ')}\n${condition}\nPage de l’offre : ${lien(o.slug)}`, image_url: photo(P[o.ph]) };
  });

  return { O, px, SELON, TEMPLATES, FORMS, PAGES, WORKFLOWS, CAMPAIGNS, LISTS, NOS_OFFRES, SECTEURS, PRODUCTS };
}
