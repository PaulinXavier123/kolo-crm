// Kit « fidélisation et réponses » : 3 programmes de points (Club Partenaires, Ambassadeurs, Contributeurs), leurs pages,
// formulaires, e-mails et scénarios automatiques, et la bibliothèque de modèles de réponse des conversations.
// Importé par kit-automatisations.mjs. Les récompenses et barèmes sont modifiables dans Fidélisation → Programmes.

export function kitFidelite(h) {
  const { URL, P, photo, hello, sign, img, btn, btnA, txt, WA_TXT, mail } = h;
  const lien = (slug) => `${URL.app}/p/${slug}/`;
  const CLUB = 'Club Partenaires Kolo', AMB = 'Ambassadeurs Kolo', CONTRIB = 'Contributeurs Kolo';
  const CONSENT = 'J’accepte que Kolo Brand Studio me recontacte au sujet de ma demande (e-mail et WhatsApp).';

  // ——— Programmes ———
  const PROGRAMS = [
    { name: CLUB, points_per_unit: 0.001, expiry_days: 365,
      tiers: [{ name: 'Partenaire', min: 0 }, { name: 'Partenaire Argent', min: 750 }, { name: 'Partenaire Or', min: 2000 }],
      rewards: [
        { name: 'Un visuel supplémentaire pour vos réseaux', points: 250 },
        { name: 'Un appel stratégique supplémentaire de 45 minutes', points: 500 },
        { name: 'L’audit digital complet offert (valeur 50 000 FCFA)', points: 1000 },
        { name: '10 % de remise sur un mois d’accompagnement', points: 2000 },
      ],
      terms: 'Réservé aux clients de Kolo Brand Studio. 1 point pour 1 000 FCFA payés, plus des points d’ancienneté : 100 points à 3 mois, 200 points à 6 mois et 400 points à 12 mois d’accompagnement. Points valables 12 mois. Paliers : Partenaire (dès l’inscription), Partenaire Argent (750 points), Partenaire Or (2 000 points). Une récompense s’utilise sur demande, n’est ni échangeable ni remboursable en argent, et se planifie avec votre interlocuteur Kolo.' },
    { name: AMB, points_per_unit: 0, expiry_days: 730,
      tiers: [{ name: 'Ambassadeur', min: 0 }, { name: 'Ambassadeur confirmé', min: 600 }],
      rewards: [
        { name: 'L’audit digital complet offert (valeur 50 000 FCFA)', points: 300 },
        { name: 'Une remise de 50 000 FCFA sur votre prochaine facture', points: 600 },
        { name: 'Une remise de 125 000 FCFA sur votre prochaine facture', points: 1200 },
      ],
      terms: 'Ouvert à tous, clients ou non. 50 points par entreprise recommandée (une seule fois par entreprise), puis 300 points quand elle signe un accompagnement avec Kolo. Points valables 24 mois. Les remises s’appliquent à une facture Kolo et ne sont pas versées en argent.' },
    { name: CONTRIB, points_per_unit: 0, expiry_days: 365,
      tiers: [{ name: 'Contributeur', min: 0 }],
      rewards: [
        { name: 'Un visuel supplémentaire pour vos réseaux', points: 150 },
        { name: 'Un appel stratégique de 45 minutes offert', points: 300 },
      ],
      terms: '100 points pour un avis envoyé, 100 points de plus si vous autorisez sa publication, 200 points pour la participation à une étude de cas. Aucun avis n’est publié sans votre accord écrit, et le texte publié vous est soumis avant. Points valables 12 mois.' },
  ];

  // ——— Formulaires ———
  const FORMS = [
    { name: 'Recommander une entreprise', slug: 'recommandation', list: null, consent: 'Je confirme que l’entreprise recommandée accepte d’être contactée par Kolo Brand Studio de ma part.',
      success: 'Merci pour votre recommandation. Vous recevez une confirmation par e-mail, et nous contactons l’entreprise sous 24 heures ouvrées.',
      fields: [{ key: 'first_name', label: 'Votre prénom', required: true }, { key: 'email', label: 'Votre e-mail', required: true }, { key: 'reco_entreprise', label: 'Entreprise recommandée', required: true }] },
    { name: 'Votre avis sur Kolo', slug: 'avis-client', list: null, consent: 'J’accepte que Kolo Brand Studio enregistre mon avis et me recontacte à son sujet.',
      success: 'Merci pour votre avis. Vos points Contributeurs sont ajoutés, une confirmation arrive par e-mail.',
      fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'avis', label: 'Votre avis', required: true }] },
    { name: 'Club Partenaires : mon solde', slug: 'club-kolo', list: null, consent: CONSENT,
      success: 'Merci. Nous vous envoyons votre solde de points et les récompenses disponibles sous 24 heures ouvrées.',
      fields: [{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }] },
  ];

  // ——— Pages ———
  const PAGES = [
    { title: 'Club Partenaires Kolo', slug: 'club-kolo', seo: { title: 'Club Partenaires Kolo · Kolo Brand Studio', description: 'Le programme de fidélité des clients de Kolo Brand Studio : des points sur chaque paiement et chaque étape de l’accompagnement, échangés contre des services pour votre marque.', image: photo(P.collegues) }, blocks: [
      { type: 'hero', title: 'Plus vous avancez avec Kolo, plus votre marque en profite.', subtitle: 'Le Club Partenaires Kolo récompense nos clients : des points sur chaque paiement et à chaque étape de l’accompagnement, à échanger contre des services pour votre marque.', cta: 'Connaître mon solde', ctaHref: '#form', image: photo(P.collegues, 'webp') },
      { type: 'features', title: 'Comment gagner des points', items: [
        { title: 'À chaque paiement', text: '1 point pour 1 000 FCFA payés. Un mois de l’offre Essentiel (250 000 FCFA) rapporte 250 points.' },
        { title: 'Avec l’ancienneté', text: '100 points à 3 mois, 200 points à 6 mois, 400 points à 12 mois d’accompagnement.' },
        { title: 'En recommandant Kolo', text: 'Programme Ambassadeurs : 50 points par entreprise recommandée, 300 points quand elle signe.' },
        { title: 'En donnant votre avis', text: 'Programme Contributeurs : 100 points par avis, 100 points de plus si vous autorisez sa publication.' },
      ] },
      { type: 'features', title: 'Les récompenses du Club', items: PROGRAMS[0].rewards.map((r) => ({ title: `${r.points} points`, text: r.name })) },
      { type: 'image', url: photo(P.reunion, 'webp'), alt: 'Rendez-vous de suivi entre Kolo Brand Studio et un client' },
      { type: 'features', title: 'Trois paliers', items: [
        { title: 'Partenaire', text: 'Dès votre premier paiement.' },
        { title: 'Partenaire Argent', text: 'À partir de 750 points : environ 3 mois d’accompagnement Essentiel.' },
        { title: 'Partenaire Or', text: 'À partir de 2 000 points : un appel de félicitations et la récompense de 10 % de remise accessible.' },
      ] },
      { type: 'faq', items: [
        { q: 'Qui peut participer ?', a: 'Tous les clients de Kolo Brand Studio, automatiquement, dès le premier paiement. Il n’y a rien à remplir.' },
        { q: 'Combien de temps les points sont-ils valables ?', a: '12 mois à partir de la date où ils sont gagnés.' },
        { q: 'Comment utiliser une récompense ?', a: 'Demandez-la à votre interlocuteur Kolo ou sur WhatsApp. Un code vous est envoyé par e-mail, puis nous planifions la récompense avec vous.' },
        { q: 'Les récompenses peuvent-elles être versées en argent ?', a: 'Non. Ce sont des services ou des remises sur une facture Kolo.' },
      ] },
      { type: 'form', formSlug: 'club-kolo', title: 'Recevoir mon solde de points', cta: 'Recevoir mon solde', consent: CONSENT, extra: [{ name: 'company', label: 'Entreprise', required: true }] }] },
    { title: 'Recommander une entreprise à Kolo', slug: 'recommander', seo: { title: 'Programme Ambassadeurs · Kolo Brand Studio', description: 'Recommandez une entreprise à Kolo Brand Studio : 50 points par recommandation, 300 points quand elle signe, échangés contre des services ou des remises.', image: photo(P.echange) }, blocks: [
      { type: 'hero', title: 'Vous connaissez une entreprise qui mérite d’être vue ?', subtitle: 'Présentez-la à Kolo. Elle passe en priorité pour l’audit gratuit du mois, et vous gagnez des points Ambassadeurs.', cta: 'Recommander une entreprise', ctaHref: '#form', image: photo(P.echange, 'webp') },
      { type: 'features', title: 'Comment ça marche', items: [
        { title: '1. Vous recommandez', text: 'Vous indiquez l’entreprise et la personne à contacter, avec son accord.' },
        { title: '2. Nous la contactons', text: 'Sous 24 heures ouvrées, en précisant que la recommandation vient de vous. Elle passe en priorité pour l’audit gratuit du mois.' },
        { title: '3. Vous gagnez des points', text: '50 points tout de suite, puis 300 points si elle signe un accompagnement.' },
      ] },
      { type: 'features', title: 'Les récompenses Ambassadeurs', items: PROGRAMS[1].rewards.map((r) => ({ title: `${r.points} points`, text: r.name })) },
      { type: 'text', title: 'Les règles', text: PROGRAMS[1].terms },
      { type: 'form', formSlug: 'recommandation', title: 'Recommander une entreprise', cta: 'Envoyer ma recommandation', consent: FORMS[0].consent, extra: [
        { name: 'company', label: 'Votre entreprise' }, { name: 'reco_entreprise', label: 'Entreprise recommandée', required: true }, { name: 'reco_contact', label: 'Personne à contacter (nom et fonction)', required: true },
        { name: 'reco_telephone', label: 'Son téléphone (WhatsApp)', required: true }, { name: 'reco_besoin', label: 'Son besoin principal', options: ['Être plus visible sur les réseaux', 'Créer ou refaire son identité', 'Avoir un site', 'Lancer des publicités', 'Je ne sais pas'] }] }] },
    { title: 'Votre avis sur Kolo Brand Studio', slug: 'votre-avis', seo: { title: 'Votre avis · Kolo Brand Studio', description: 'Donnez votre avis sur votre accompagnement avec Kolo Brand Studio et gagnez des points Contributeurs.', image: photo(P.dirigeante) }, blocks: [
      { type: 'hero', title: 'Votre avis nous aide à mieux vous accompagner.', subtitle: '2 minutes pour nous dire ce qui fonctionne et ce que nous pouvons améliorer. Vous gagnez 100 points Contributeurs.', cta: 'Donner mon avis', ctaHref: '#form', image: photo(P.dirigeante, 'webp') },
      { type: 'text', title: 'Ce que nous faisons de votre avis', text: 'Nous le lisons en équipe et nous vous répondons.\nNous ne publions rien sans votre accord : si vous l’autorisez, le texte publié vous est soumis avant.\nSi vous autorisez la publication, vous gagnez 100 points de plus.' },
      { type: 'form', formSlug: 'avis-client', title: 'Donner mon avis', cta: 'Envoyer mon avis', consent: FORMS[1].consent, extra: [
        { name: 'company', label: 'Entreprise', required: true },
        { name: 'note', label: 'Votre note sur 10', required: true, options: ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1'] },
        { name: 'avis', label: 'Ce que Kolo vous a apporté, et ce que nous pouvons améliorer', required: true },
        { name: 'temoignage', label: 'Publier votre avis comme témoignage ?', required: true, options: ['Oui, publication autorisée après relecture', 'Non, avis interne seulement'] }] }] },
  ];

  // ——— E-mails ———
  const TEMPLATES = [
    { name: 'Fidélité — points crédités', category: 'Fidélisation', transactional: true, subject: '{{event.points}} points ajoutés à votre compte {{event.program}}', blocks: [hello,
      txt('{{event.points}} points viennent d’être ajoutés à votre compte {{event.program}}.\nMotif : {{event.reason}}.'),
      txt('Votre solde : {{event.balance}} points. Votre palier : {{event.tier|en cours}}.'),
      img('collegues', 'Équipe Kolo Brand Studio'),
      btn('Voir les récompenses', lien('club-kolo')), txt('Pour utiliser une récompense, écrivez à votre interlocuteur Kolo ou sur WhatsApp au +225 07 49 62 32 33.'), ...sign] },
    { name: 'Fidélité — nouveau palier', category: 'Fidélisation', transactional: true, subject: 'Vous passez au palier {{event.tier}}', blocks: [hello,
      txt('Avec {{event.balance}} points, vous passez au palier {{event.tier}} du programme {{event.program}}. Merci pour votre confiance.'),
      txt('Votre interlocuteur Kolo vous appelle dans les prochains jours pour faire le point sur votre marque et sur les récompenses que vous pouvez utiliser.'),
      img('reunion', 'Point de suivi avec Kolo Brand Studio'), btn('Voir les récompenses', lien('club-kolo')), ...sign] },
    { name: 'Fidélité — récompense utilisée', category: 'Fidélisation', transactional: true, subject: 'Votre récompense : {{event.reward}}', blocks: [hello,
      txt('Votre récompense « {{event.reward}} » est enregistrée ({{event.points}} points utilisés).\nVotre code : {{event.coupon}}. Il est valable 90 jours.'),
      txt('Votre interlocuteur Kolo vous contacte pour la planifier avec vous. Solde restant : {{event.balance}} points.'),
      img('equipe', 'Équipe Kolo Brand Studio au travail'), btn('Nous écrire sur WhatsApp', URL.wa), ...sign] },
    { name: 'Ambassadeurs — recommandation reçue', category: 'Fidélisation', transactional: true, subject: 'Merci pour votre recommandation', blocks: [hello,
      txt('Merci d’avoir recommandé {{event.data.reco_entreprise|une entreprise}} à Kolo Brand Studio. 50 points Ambassadeurs sont ajoutés à votre compte.'),
      txt('La suite :\n1. Nous contactons {{event.data.reco_contact|la personne indiquée}} sous 24 heures ouvrées, en précisant que la recommandation vient de vous.\n2. L’entreprise passe en priorité pour l’audit gratuit du mois.\n3. Si elle signe un accompagnement, vous recevez 300 points de plus.'),
      img('echange', 'Mise en relation entre entrepreneurs'), btn('Voir les récompenses Ambassadeurs', lien('recommander')), ...sign] },
    { name: 'Contributeurs — avis reçu', category: 'Fidélisation', transactional: true, subject: 'Merci pour votre avis', blocks: [hello,
      txt('Merci d’avoir pris le temps de donner votre avis. Nous le lisons en équipe et nous vous répondons.'),
      txt('100 points Contributeurs sont ajoutés à votre compte. Si vous avez autorisé la publication, 100 points de plus sont ajoutés, et nous vous soumettons le texte avant toute publication.'),
      img('collegues', 'Équipe Kolo à l’écoute de ses clients'), txt(WA_TXT), ...sign] },
    { name: 'Club — demande de solde reçue', category: 'Fidélisation', transactional: true, subject: 'Votre solde de points arrive', blocks: [hello,
      txt('Votre demande est bien reçue. Nous vous envoyons votre solde de points et les récompenses disponibles sous 24 heures ouvrées.'),
      img('collegues', 'Équipe Kolo Brand Studio'), txt(WA_TXT), ...sign] },
  ];

  // ——— Scénarios ———
  const WORKFLOWS = [
    { name: 'Fidélité : points sur chaque paiement (Club Partenaires)', trigger: { type: 'payment.succeeded' }, allow_reentry: true, steps: [
      ['p', 'add_points', { program: CLUB, fromAmount: true, reason: 'Paiement reçu' }, 'fin'], ['fin', 'end', {}, null]] },
    { name: 'Fidélité : e-mail à chaque gain de points', trigger: { type: 'loyalty.points_earned' }, allow_reentry: true, steps: [
      ['m', 'send_email', mail('Fidélité — points crédités', true), 'fin'], ['fin', 'end', {}, null]] },
    { name: 'Fidélité : nouveau palier atteint', trigger: { type: 'loyalty.tier_reached' }, allow_reentry: true, steps: [
      ['m', 'send_email', mail('Fidélité — nouveau palier', true), 'n'],
      ['n', 'notify', { title: 'Palier {{event.tier}} atteint : {{contact.first_name}} {{contact.last_name}}', body: '{{event.program}} · solde {{event.balance}} points.' }, 't'],
      ['t', 'create_task', { title: 'Appeler {{contact.first_name}} : palier {{event.tier}} atteint ({{event.program}}), faire le point et proposer une récompense', taskType: 'call', dueInHours: 72, priority: 'high' }, 'fin'], ['fin', 'end', {}, null]] },
    { name: 'Fidélité : récompense utilisée', trigger: { type: 'loyalty.reward_redeemed' }, allow_reentry: true, steps: [
      ['m', 'send_email', mail('Fidélité — récompense utilisée', true), 't'],
      ['t', 'create_task', { title: 'Planifier la récompense « {{event.reward}} » avec {{contact.first_name}} (code {{event.coupon}})', taskType: 'follow_up', dueInHours: 48, priority: 'high' }, 'n'],
      ['n', 'notify', { title: 'Récompense utilisée : {{contact.first_name}} {{contact.last_name}}', body: '{{event.reward}} · code {{event.coupon}}.' }, 'fin'], ['fin', 'end', {}, null]] },
    { name: 'Club : points d’ancienneté (3, 6 et 12 mois)', trigger: { type: 'deal.won' }, allow_reentry: true, steps: [
      ['w1', 'wait', { days: 90 }, 'c1'], ['c1', 'condition', { field: '', operator: 'has_tag', value: 'Client' }, 'a1', 'fin'],
      ['a1', 'add_points', { program: CLUB, points: 100, reason: '3 mois d’accompagnement' }, 'w2'],
      ['w2', 'wait', { days: 90 }, 'c2'], ['c2', 'condition', { field: '', operator: 'has_tag', value: 'Client' }, 'a2', 'fin'],
      ['a2', 'add_points', { program: CLUB, points: 200, reason: '6 mois d’accompagnement' }, 'w3'],
      ['w3', 'wait', { days: 180 }, 'c3'], ['c3', 'condition', { field: '', operator: 'has_tag', value: 'Client' }, 'a3', 'fin'],
      ['a3', 'add_points', { program: CLUB, points: 400, reason: '12 mois d’accompagnement' }, 'fin'], ['fin', 'end', {}, null]] },
    { name: 'Ambassadeurs : recommandation reçue', trigger: { type: 'form.submitted', filter: { slug: 'recommandation' } }, allow_reentry: true, steps: [
      ['m', 'send_email', mail('Ambassadeurs — recommandation reçue', true), 'p'],
      ['p', 'add_points', { program: AMB, points: 50, reason: 'Recommandation : {{event.data.reco_entreprise}}' }, 'g'],
      ['g', 'add_tag', { tag: 'Ambassadeur' }, 'a'], ['a', 'assign', { admin: true }, 'd'],
      ['d', 'create_deal', { name: 'Recommandation : {{event.data.reco_entreprise}} (par {{contact.first_name}} {{contact.last_name}})', value: 0 }, 'k'],
      ['k', 'create_task', { title: 'Contacter {{event.data.reco_entreprise}} : {{event.data.reco_contact}}, {{event.data.reco_telephone}} (besoin : {{event.data.reco_besoin|à préciser}}), recommandée par {{contact.first_name}}', taskType: 'call', dueInHours: 24, priority: 'urgent' }, 'k2'],
      ['k2', 'create_task', { title: 'Suivi : si {{event.data.reco_entreprise}} signe, ajouter 300 points Ambassadeurs à {{contact.first_name}} (fiche contact, onglet Fidélité)', taskType: 'follow_up', dueInHours: 720, priority: 'normal' }, 'n'],
      ['n', 'notify', { title: 'Recommandation reçue de {{contact.first_name}} {{contact.last_name}}', body: '{{event.data.reco_entreprise}} · {{event.data.reco_contact}} · {{event.data.reco_telephone}}.' }, 'fin'], ['fin', 'end', {}, null]] },
    { name: 'Contributeurs : avis client reçu', trigger: { type: 'form.submitted', filter: { slug: 'avis-client' } }, allow_reentry: true, steps: [
      ['m', 'send_email', mail('Contributeurs — avis reçu', true), 'p'],
      ['p', 'add_points', { program: CONTRIB, points: 100, reason: 'Avis envoyé' }, 'g'], ['g', 'add_tag', { tag: 'Avis donné' }, 'c'],
      ['c', 'condition', { field: 'event.data.temoignage', operator: 'contains', value: 'oui' }, 'p2', 'n'],
      ['p2', 'add_points', { program: CONTRIB, points: 100, reason: 'Publication de l’avis autorisée' }, 't'],
      ['t', 'create_task', { title: 'Témoignage de {{contact.first_name}} ({{event.data.company}}) : préparer le texte et le faire valider par écrit avant publication', taskType: 'follow_up', dueInHours: 72, priority: 'normal' }, 'n'],
      ['n', 'notify', { title: 'Avis reçu : {{event.data.note}}/10 de {{contact.first_name}} ({{event.data.company}})', body: '« {{event.data.avis}} » · Publication : {{event.data.temoignage}}.' }, 'fin'], ['fin', 'end', {}, null]] },
    { name: 'Club : demande de solde', trigger: { type: 'form.submitted', filter: { slug: 'club-kolo' } }, allow_reentry: true, steps: [
      ['m', 'send_email', mail('Club — demande de solde reçue', true), 't'],
      ['t', 'create_task', { title: 'Envoyer à {{contact.first_name}} ({{event.data.company}}) son solde de points et ses récompenses (fiche contact, onglet Fidélité)', taskType: 'email', dueInHours: 24, priority: 'high' }, 'fin'], ['fin', 'end', {}, null]] },
  ];

  // ——— Modèles de réponse (Conversations) : {prénom} est remplacé par le prénom du contact ———
  const S = '\n\nL’équipe Kolo Brand Studio';
  const REPLIES = [
    ['Accueil : premier message', 'Bonjour {prénom}, merci pour votre message. Je suis à votre écoute : quelle est votre activité, et que voulez-vous obtenir pour votre marque ?' + S],
    ['Accueil : hors horaires', 'Bonjour {prénom}, merci pour votre message. Notre équipe vous répond aux heures ouvrées, du lundi au vendredi. Pour gagner du temps, envoyez-nous le lien de votre page ou de votre site.' + S],
    ['Audit gratuit : explication', 'Bonjour {prénom}, l’audit gratuit est un diagnostic court de votre présence en ligne, réservé aux 10 premières entreprises du mois.\n1. Vous nous envoyez le lien de votre page ou de votre site.\n2. Nous l’analysons : message, visuels, régularité, moyens de contact.\n3. Nous vous présentons vos priorités en 30 minutes, en visio, sur WhatsApp ou à Abidjan.\nSans engagement. Voulez-vous réserver votre place ?' + S],
    ['Audit gratuit : demander le lien', 'Merci {prénom}. Pour préparer votre audit, envoyez-nous ici :\n1. le lien de votre page Facebook, Instagram ou de votre site ;\n2. votre secteur d’activité ;\n3. ce que vous voulez obtenir cette année.' + S],
    ['Audit gratuit : place confirmée', 'Bonne nouvelle {prénom} : votre place pour l’audit gratuit de ce mois est confirmée. Choisissez votre créneau de 30 minutes ici : ' + URL.rdv + S],
    ['Audit gratuit : places du mois complètes', 'Merci {prénom}. Les 10 places d’audit gratuit de ce mois sont attribuées. Nous pouvons vous inscrire en priorité pour le mois prochain, ou vous proposer l’audit digital complet (à partir de 50 000 FCFA, selon la complexité), plus détaillé. Que préférez-vous ?' + S],
    ['Offres : les formules et les prix', 'Bonjour {prénom}, voici nos formules mensuelles :\n• Essentiel, 250 000 FCFA par mois : 20 publications sur 2 à 3 réseaux, calendrier validé avec vous, reporting et 1 appel stratégique.\n• Croissance, 400 000 FCFA par mois : tout l’Essentiel, plus vos campagnes Meta Ads gérées, un suivi hebdomadaire et 2 appels stratégiques.\n• Sur mesure, sur devis : selon vos objectifs.\nLe détail : ' + `${URL.app}/p/nos-offres/` + S],
    ['Offres : conditions', 'Les conditions des formules mensuelles :\n• engagement minimum de 3 mois ;\n• budget publicitaire payé directement par vous, sur votre propre compte publicitaire ;\n• paiement au début de chaque mois par Wave, Orange Money, MTN Money ou virement ;\n• périmètre et montants confirmés dans la proposition commerciale.' + S],
    ['Offres : prestations ponctuelles', 'Nos prestations ponctuelles :\n• Audit digital complet : à partir de 50 000 FCFA.\n• Identité de marque (logo, couleurs, charte) : à partir de 200 000 FCFA.\n• Stratégie de marque sur 3 mois : à partir de 300 000 FCFA.\n• Site vitrine professionnel : à partir de 400 000 FCFA.\nCe sont des prix de départ : le montant exact dépend de la complexité de votre projet (taille de l’entreprise, nombre de supports, de marchés ou de pages). Il est confirmé dans un devis, avant tout démarrage.' + S],
    ['Devis : demande d’informations', 'Merci {prénom}. Pour vous proposer un devis juste, pouvez-vous me préciser :\n1. votre activité et vos objectifs ;\n2. ce qui existe déjà (logo, site, réseaux) ;\n3. votre calendrier et votre budget ?' + S],
    ['Devis : envoi', 'Bonjour {prénom}, voici notre proposition. Elle reprend le périmètre, le calendrier, le montant et les conditions dont nous avons parlé. Je reste disponible pour en discuter : un appel de 15 minutes vous conviendrait-il cette semaine ?' + S],
    ['Devis : relance', 'Bonjour {prénom}, avez-vous pu regarder notre proposition ? Si un point vous pose question (périmètre, budget, calendrier), dites-le-moi : nous pouvons l’ajuster.' + S],
    ['Rendez-vous : proposer un créneau', 'Bonjour {prénom}, je vous propose un échange de 30 minutes pour faire le point. Choisissez le créneau qui vous convient ici : ' + URL.rdv + S],
    ['Rendez-vous : rappel', 'Bonjour {prénom}, petit rappel de notre rendez-vous prévu. Pensez à avoir sous la main le lien de votre page ou de votre site. En cas d’empêchement, prévenez-nous ici.' + S],
    ['Paiement : moyens et coordonnées', 'Bonjour {prénom}, vous pouvez régler par Wave, Orange Money, MTN Money ou virement. Envoyez-nous la capture ou la référence de la transaction après le paiement : nous vous confirmons la réception.' + S],
    ['Paiement : confirmation de réception', 'Merci {prénom}, nous confirmons la réception de votre paiement. Votre projet continue, et les points correspondants sont ajoutés à votre compte Club Partenaires Kolo.' + S],
    ['Client : démarrage du projet', 'Bonjour {prénom}, bienvenue chez Kolo Brand Studio. Pour démarrer, nous avons besoin de :\n1. votre logo et vos couleurs ;\n2. les accès à vos pages (ou un rôle d’administrateur) ;\n3. vos photos et textes disponibles.\nNous fixons ensuite la réunion de lancement.' + S],
    ['Client : validation d’un livrable', 'Bonjour {prénom}, voici la proposition pour validation. Dites-nous « Validé » si elle vous convient, ou indiquez les modifications souhaitées.' + S],
    ['Fidélité : présentation du Club', 'Bonjour {prénom}, en tant que client Kolo, vous faites partie du Club Partenaires : 1 point pour 1 000 FCFA payés, des points d’ancienneté, et des récompenses comme un visuel supplémentaire ou un appel stratégique. Tout est expliqué ici : ' + `${URL.app}/p/club-kolo/` + S],
    ['Fidélité : solde de points', 'Bonjour {prénom}, votre solde Club Partenaires Kolo est de [nombre] points (palier [palier]). Vous pouvez utiliser : [récompense disponible]. Voulez-vous la planifier ?' + S],
    ['Recommandation : inviter à recommander', 'Merci {prénom} pour votre confiance. Si une entreprise de votre entourage veut une marque plus claire et plus visible, vous pouvez nous la présenter ici : ' + `${URL.app}/p/recommander/` + '\nElle passe en priorité pour l’audit gratuit du mois, et vous gagnez des points Ambassadeurs.' + S],
    ['Avis : demander un avis', 'Bonjour {prénom}, votre avis sur notre accompagnement nous aide à progresser. 2 minutes ici : ' + `${URL.app}/p/votre-avis/` + '\nVous gagnez 100 points Contributeurs. Nous ne publions rien sans votre accord.' + S],
    ['Réclamation : accusé de réception', 'Bonjour {prénom}, merci de nous avoir signalé ce problème. Je le prends en charge et je reviens vers vous sous 24 heures ouvrées avec une solution.' + S],
    ['Clôture : fin de conversation', 'Merci {prénom}. Je clôture cette conversation ; écrivez-nous ici à tout moment si vous avez une autre question.' + S],
    ['Hors sujet : réorientation', 'Bonjour {prénom}, merci pour votre message. Kolo Brand Studio accompagne les entreprises sur leur marque, leur communication et leur marketing. Pour une autre demande, nous ne sommes pas le bon interlocuteur, mais nous restons disponibles pour votre marque.' + S],
  ].map(([name, body]) => ({ name, body }));
  // Anciennes versions de réponses réécrites (prix selon la complexité) : mises à jour seulement si personne ne les a modifiées.
  const REPLIES_OLD = {
    'Offres : prestations ponctuelles': 'Nos prestations ponctuelles :\n• Audit digital complet : à partir de 50 000 FCFA.\n• Identité de marque (logo, couleurs, charte) : à partir de 200 000 FCFA.\n• Stratégie de marque sur 3 mois : à partir de 300 000 FCFA.\n• Site vitrine professionnel : à partir de 400 000 FCFA.\nLe prix exact dépend de votre besoin : il est confirmé dans un devis.' + S,
    'Audit gratuit : places du mois complètes': 'Merci {prénom}. Les 10 places d’audit gratuit de ce mois sont attribuées. Nous pouvons vous inscrire en priorité pour le mois prochain, ou vous proposer l’audit digital complet (à partir de 50 000 FCFA), plus détaillé. Que préférez-vous ?' + S,
  };

  return { REPLIES_OLD, PROGRAMS, FORMS, PAGES, TEMPLATES, WORKFLOWS, REPLIES };
}
