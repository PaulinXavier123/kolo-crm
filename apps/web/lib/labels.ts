// Libellés français des champs et valeurs (l'API reste en identifiants techniques stables).
export const FIELD: Record<string, string> = {
  ab_split: 'Part variante B (%)', active: 'Actif', address: 'Adresse', amount: 'Montant', assignee_id: 'Assigné à', attributes: 'Attributs personnalisés',
  audience: 'Audience', author_id: 'Auteur', availability: 'Disponibilités', birthday: 'Anniversaire', blocks: 'Blocs', body: 'Contenu', category: 'Catégorie',
  channel: 'Canal', city: 'Ville', code: 'Code', color: 'Couleur', company_id: 'Entreprise', completed_at: 'Terminée le', consent: 'Consentement',
  consent_text: 'Texte de consentement', contact_id: 'Contact', content: 'Contenu', conversions: 'Conversions', country: 'Pays', created_at: 'Créé le',
  currency: 'Devise', custom_domain: 'Domaine personnalisé', data: 'Données', deal_id: 'Opportunité', definition: 'Conditions', description: 'Description',
  direction: 'Sens', due_at: 'Échéance', duration_min: 'Durée (min)', duration_sec: 'Durée (s)', email: 'E-mail', email_consent: 'Consentement e-mail',
  endpoint: 'Point de terminaison', ends_at: 'Fin', entity: 'Objet', event_type: 'Événement', expected_close_date: 'Clôture prévue', expires_at: 'Expire le',
  expiry_days: 'Expiration (jours)', fields: 'Champs', file_id: 'Fichier', first_name: 'Prénom', first_response_at: '1re réponse', first_response_hours: '1re réponse (h)',
  form_id: 'Formulaire', from_number: 'De', global_discount: 'Remise globale', industry: "Secteur d'activité", is_default: 'Par défaut', items: 'Lignes',
  job_title: 'Fonction', key: 'Clé', keys: 'Clés', kind: 'Type', label: 'Libellé', labels: 'Étiquettes', last_interaction_at: 'Dernière interaction',
  last_message_at: 'Dernier message', last_name: 'Nom', legal_name: 'Raison sociale', list_id: 'Liste', location: 'Lieu', lost_reason: 'Motif de perte',
  match_category: 'Si catégorie', match_priority: 'Si priorité', metadata: 'Métadonnées', name: 'Nom', notes: 'Notes', number: 'Numéro', object_id: 'Objet',
  occurred_at: 'Date', options: 'Options', order_id: 'Commande', owner_id: 'Responsable', payload: 'Données', payment_url: 'Lien de paiement', phone: 'Téléphone',
  pipeline_id: 'Pipeline', platform: 'Plateforme', points: 'Points', points_per_unit: 'Points par unité', position: 'Position', price: 'Prix', priority: 'Priorité',
  probability: 'Probabilité (%)', program_id: 'Programme', provider: 'Prestataire', provider_ref: 'Réf. prestataire', published_at: 'Publiée le', quote_id: 'Devis',
  reason: 'Motif', reconciled: 'Rapproché', recording_consent: 'Enregistrement autorisé', redirect_url: 'Redirection', reminder_at: 'Rappel', required: 'Obligatoire',
  resolution_hours: 'Résolution (h)', rewards: 'Récompenses', scheduled_at: 'Programmée le', schema: 'Schéma', score: 'Score', sender_email: "E-mail d'expédition",
  sender_name: "Nom d'expéditeur", sent_at: 'Envoyée le', seo: 'SEO', service: 'Prestation', signature_status: 'Signature', size: 'Taille', sku: 'Référence',
  slug: 'Adresse (slug)', sms_consent: 'Consentement SMS', source: 'Source', stage_id: 'Étape', starts_at: 'Début', stats: 'Statistiques', status: 'Statut',
  stock: 'Stock', subject: 'Objet', subject_b: 'Objet variante B', submissions_count: 'Réponses', success_message: 'Message de confirmation', summary: 'Résumé',
  tags: 'Tags', template_id: 'Modèle', terms: 'Conditions', tiers: 'Niveaux', title: 'Titre', to_number: 'Vers', total: 'Total', transactional: 'Transactionnel',
  trigger: 'Déclencheur', type: 'Type', unread: 'Non lu', updated_at: 'Modifié le', used_at: 'Utilisé le', user_id: 'Utilisateur', valid_until: "Valable jusqu'au",
  value: 'Valeur', variants: 'Variantes', views: 'Vues', wallet_pass: 'Carte wallet', website: 'Site web', whatsapp_consent: 'Consentement WhatsApp',
  whatsapp_template: 'Modèle WhatsApp', contacts_count: 'Contacts', subscribers: 'Abonnés',
};
export const fieldLabel = (f: string) => FIELD[f] ?? f.replace(/_/g, ' ');

export const VALUE: Record<string, string> = {
  abandoned: 'Abandonné', accepted: 'Accepté', active: 'Actif', cancelled: 'Annulé', cart: 'Panier', closed: 'Fermé', completed: 'Terminé', confirmed: 'Confirmé',
  customer: 'Client', done: 'Fait', draft: 'Brouillon', expired: 'Expiré', in_progress: 'En cours', inactive: 'Inactif', lead: 'Prospect', lost: 'Perdu',
  open: 'Ouvert', paid: 'Payé', partner: 'Partenaire', paused: 'En pause', pending: 'En attente', prospect: 'Prospect', published: 'Publiée', qualified: 'Qualifié',
  refunded: 'Remboursé', refused: 'Refusé', resolved: 'Résolu', sent: 'Envoyé', shipped: 'Expédié', tentative: 'Provisoire', todo: 'À faire', won: 'Gagné',
  scheduled: 'Programmée', sending: 'En cours d’envoi', failed: 'Échec', succeeded: 'Réussi', delivered: 'Délivré', queued: 'En file', waiting: 'En attente',
  running: 'En cours', subscribed: 'Abonné', unsubscribed: 'Désabonné', disabled: 'Désactivé', connected: 'Connecté', disconnected: 'Non connecté', error: 'Erreur',
  low: 'Basse', normal: 'Normale', high: 'Haute', urgent: 'Urgente', inbound: 'Entrant', outbound: 'Sortant',
  call: 'Appel', email: 'E-mail', meeting: 'Réunion', follow_up: 'Relance', quote: 'Devis', tracking: 'Suivi', custom: 'Personnalisée',
  sms: 'SMS', whatsapp: 'WhatsApp', push: 'Push', chat: 'Chat web', messenger: 'Messenger', instagram: 'Instagram',
  text: 'Texte', number: 'Nombre', date: 'Date', boolean: 'Oui / Non', select: 'Liste de choix', amount: 'Montant', percent: 'Pourcentage',
  contacts: 'Contacts', companies: 'Entreprises', deals: 'Opportunités', web: 'Web', ios: 'iOS', android: 'Android',
};
export const valueLabel = (v: unknown) => (v === null || v === undefined ? '—' : VALUE[String(v)] ?? String(v));

// Couleur de pastille par statut (sauge = positif, rose = attention, lavande = en cours).
export const tone = (v: unknown): 'sauge' | 'rose' | 'lavande' | 'mist' | 'ink' => {
  const s = String(v);
  if (['won', 'customer', 'paid', 'done', 'completed', 'active', 'published', 'resolved', 'accepted', 'confirmed', 'delivered', 'succeeded', 'connected', 'subscribed', 'qualified'].includes(s)) return 'sauge';
  if (['lost', 'refused', 'failed', 'cancelled', 'expired', 'urgent', 'high', 'abandoned', 'unsubscribed', 'disabled', 'refunded'].includes(s)) return 'rose';
  if (['open', 'in_progress', 'sending', 'scheduled', 'pending', 'lead', 'prospect', 'running', 'waiting', 'queued', 'todo'].includes(s)) return 'lavande';
  return 'mist';
};

// Champs « clé étrangère » → nom affiché fourni par les jointures de l'API (aucune requête par ligne : règle 8).
export const JOIN_LABEL: Record<string, string> = { owner_id: 'owner_name', company_id: 'company_name', contact_id: 'contact_name', assignee_id: 'assignee_name', pipeline_id: 'pipeline_name', stage_id: 'stage_name', program_id: 'program_name', list_id: 'list_name', author_id: 'author_name', user_id: 'user_name', deal_id: 'deal_name', object_id: 'object_name' };
// Table référencée → ressource REST.
export const REF_RESOURCE: Record<string, string> = { pipeline_stages: 'pipeline-stages', email_templates: 'templates', loyalty_programs: 'loyalty-programs', custom_objects: 'custom-objects', landing_pages: 'pages' };
export const refResource = (t: string) => REF_RESOURCE[t] ?? t;

export const MONEY_FIELDS = new Set(['value', 'total', 'amount', 'price', 'global_discount']);
