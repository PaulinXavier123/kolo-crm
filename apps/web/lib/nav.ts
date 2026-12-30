// Les 15 rubriques de navigation du cahier des charges (§ 5.5), chacune protégée par une permission module:read.
export type NavItem = { label: string; href: string };
export type NavSection = { key: string; label: string; module: string; href?: string; items?: NavItem[] };

export const NAV: NavSection[] = [
  { key: 'home', label: 'Accueil', module: 'analytics', href: '/' },
  { key: 'funnel', label: 'Funnel marketing', module: 'marketing', href: '/funnel' },
  { key: 'clients', label: 'Espace clients', module: 'crm', href: '/clients' },
  { key: 'prospection', label: 'Agent de prospection', module: 'sales', href: '/prospection' },
  { key: 'crm', label: 'CRM', module: 'crm', items: [
    { label: 'Contacts', href: '/r/contacts' }, { label: 'Entreprises', href: '/r/companies' }, { label: 'Listes', href: '/r/lists' },
    { label: 'Segments', href: '/crm/segments' }, { label: 'Scoring', href: '/r/scoring-rules' }, { label: 'Doublons', href: '/crm/doublons' },
    { label: 'Notes', href: '/r/notes' }, { label: 'Activités', href: '/r/activities' }, { label: 'Tags', href: '/r/tags' },
  ] },
  { key: 'sales', label: 'Ventes', module: 'sales', items: [
    { label: 'Pipeline', href: '/ventes/pipeline' }, { label: 'Opportunités', href: '/r/deals' }, { label: 'Tâches', href: '/r/tasks' },
    { label: 'Devis', href: '/r/quotes' }, { label: 'Prévisions', href: '/ventes/previsions' }, { label: 'Rendez-vous', href: '/r/meetings' },
    { label: 'Pages de réservation', href: '/r/booking-pages' }, { label: 'Appels', href: '/r/calls' }, { label: 'Documents', href: '/r/documents' },
    { label: 'Pipelines & étapes', href: '/r/pipelines' },
  ] },
  { key: 'marketing', label: 'Marketing', module: 'marketing', items: [
    { label: 'Modèles de messages', href: '/r/templates' }, { label: 'Pop-ups', href: '/r/popups' }, { label: 'Abonnés push', href: '/r/push-subscriptions' },
    { label: 'Liste de suppression', href: '/r/suppressions' }, { label: 'Assistant IA', href: '/ia' },
  ] },
  { key: 'automation', label: 'Automatisations', module: 'automation', href: '/automatisations' },
  { key: 'conversations', label: 'Conversations', module: 'conversations', items: [
    { label: 'Boîte de réception', href: '/conversations' }, { label: 'Modèles de réponse', href: '/r/reply-templates' },
  ] },
  { key: 'support', label: 'Service client', module: 'support', items: [
    { label: 'Tickets', href: '/r/tickets' }, { label: 'Base de connaissances', href: '/r/kb-articles' }, { label: 'SLA', href: '/r/sla-policies' },
    { label: 'Routage', href: '/r/routing-rules' }, { label: 'Rapport support', href: '/service/rapport' },
  ] },
  { key: 'campaigns', label: 'Campagnes', module: 'marketing', href: '/r/campaigns' },
  { key: 'forms', label: 'Formulaires et pages', module: 'marketing', items: [
    { label: 'Calendrier éditorial', href: '/calendrier' }, { label: 'Liens & partage', href: '/liens' }, { label: 'Formulaires', href: '/r/forms' }, { label: 'Landing pages', href: '/r/pages' },
  ] },
  { key: 'ecommerce', label: 'E-commerce', module: 'ecommerce', items: [
    { label: 'Produits', href: '/r/products' }, { label: 'Commandes', href: '/r/orders' }, { label: 'Paiements', href: '/r/payments' },
  ] },
  { key: 'loyalty', label: 'Fidélisation', module: 'loyalty', items: [
    { label: 'Programmes', href: '/r/loyalty-programs' }, { label: 'Mouvements de points', href: '/r/loyalty-transactions' }, { label: 'Coupons & wallet', href: '/r/coupons' },
  ] },
  { key: 'data', label: 'Données', module: 'data', items: [
    { label: 'Importer', href: '/donnees/import' }, { label: 'Exports', href: '/donnees/exports' }, { label: 'Objets personnalisés', href: '/r/custom-objects' },
    { label: 'Enregistrements', href: '/r/custom-records' }, { label: 'Champs personnalisés', href: '/r/custom-fields' }, { label: 'Événements', href: '/r/events' },
  ] },
  { key: 'analytics', label: 'Analytics', module: 'analytics', items: [
    { label: 'Explorateur', href: '/analytics' }, { label: 'Rapports enregistrés', href: '/r/reports' },
  ] },
  { key: 'integrations', label: 'Intégrations', module: 'integrations', href: '/integrations' },
  { key: 'admin', label: 'Administration', module: 'admin', href: '/admin' },
];

// Titres et liens spécifiques des pages génériques.
export const RESOURCE_UI: Record<string, { title: string; detailHref?: (id: string) => string; hide?: string[]; exportType?: string }> = {
  contacts: { title: 'Contacts', exportType: 'contacts', hide: ['company_id', 'owner_id', 'last_name', 'source'] },
  companies: { title: 'Entreprises', exportType: 'companies' },
  deals: { title: 'Opportunités', exportType: 'deals', hide: ['pipeline_id', 'stage_id', 'position'] },
  campaigns: { title: 'Campagnes', detailHref: (id) => `/campagnes/${id}`, hide: ['stats'] },
  conversations: { title: 'Conversations', detailHref: (id) => `/conversations?id=${id}` },
  orders: { title: 'Commandes', exportType: 'orders' },
  forms: { title: 'Formulaires', exportType: 'form_submissions' },
};

export const TITLES: Record<string, string> = {
  lists: 'Listes', segments: 'Segments', tags: 'Tags', 'custom-fields': 'Champs personnalisés', 'scoring-rules': 'Règles de scoring', notes: 'Notes', activities: 'Activités',
  pipelines: 'Pipelines', 'pipeline-stages': 'Étapes de pipeline', tasks: 'Tâches', quotes: 'Devis', meetings: 'Rendez-vous', 'booking-pages': 'Pages de réservation', calls: 'Journal d’appels',
  documents: 'Documents', templates: 'Modèles de messages', pages: 'Landing pages', popups: 'Pop-ups', suppressions: 'Liste de suppression', 'push-subscriptions': 'Abonnés push',
  'reply-templates': 'Modèles de réponse', tickets: 'Tickets', 'kb-articles': 'Base de connaissances', 'sla-policies': 'Politiques SLA', 'routing-rules': 'Règles de routage',
  products: 'Produits', payments: 'Paiements', 'loyalty-programs': 'Programmes de fidélité', 'loyalty-transactions': 'Mouvements de points', coupons: 'Coupons et cartes wallet',
  'custom-objects': 'Objets personnalisés', 'custom-records': 'Enregistrements personnalisés', events: 'Événements', reports: 'Rapports enregistrés', teams: 'Équipes',
};
