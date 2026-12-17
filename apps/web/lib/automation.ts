export const TRIGGER_LABEL: Record<string, string> = {
  'contact.created': 'Nouveau contact', 'contact.updated': 'Mise à jour d’un contact', 'form.submitted': 'Soumission de formulaire', 'contact.subscribed': 'Inscription à une liste',
  'email.clicked': 'Clic dans un e-mail', 'order.created': 'Achat', 'cart.abandoned': 'Abandon de panier', 'deal.created': 'Opportunité créée', 'deal.updated': 'Changement d’étape',
  'deal.won': 'Opportunité gagnée', 'deal.lost': 'Opportunité perdue', 'meeting.booked': 'Rendez-vous réservé', 'date.birthday': 'Date anniversaire', 'api.event': 'Événement API', 'payment.succeeded': 'Paiement réussi', 'ticket.created': 'Ticket créé', 'whatsapp.received': 'Message WhatsApp reçu (mot-clé)',
  'loyalty.points_earned': 'Points de fidélité gagnés', 'loyalty.tier_reached': 'Nouveau palier de fidélité atteint', 'loyalty.reward_redeemed': 'Récompense de fidélité utilisée',
};
export const STEP_LABEL: Record<string, string> = {
  send_email: 'Envoyer un e-mail', send_sms: 'Envoyer un SMS', send_whatsapp: 'Envoyer un WhatsApp', notify: 'Notifier un collaborateur', set_attribute: 'Modifier un attribut',
  add_tag: 'Ajouter un tag', remove_tag: 'Retirer un tag', create_task: 'Créer une tâche', create_deal: 'Créer une opportunité', assign: 'Affecter un responsable',
  webhook: 'Appeler un webhook', wait: 'Attendre (délai)', condition: 'Condition (branche Oui / Non)', add_to_list: 'Ajouter à une liste', add_points: 'Ajouter des points de fidélité', create_coupon: 'Créer un code de réduction personnel', end: 'Fin',
};
// Champs de configuration par type d'étape (clés lues par le moteur d'exécution côté worker).
export const STEP_FIELDS: Record<string, [string, string, 'text' | 'textarea' | 'number' | 'user' | 'list' | 'template' | 'select' | 'program' | 'bool', string[]?][]> = {
  send_email: [['templateId', 'Modèle d’e-mail (sinon objet et message ci-dessous)', 'template'], ['subject', 'Objet', 'text'], ['body', 'Message', 'textarea']], send_sms: [['body', 'Texte', 'textarea']],
  send_whatsapp: [['template', 'Modèle approuvé', 'text'], ['text', 'Ou message libre (seulement en réponse à un message reçu depuis moins de 24 h)', 'textarea']], notify: [['userId', 'Collaborateur', 'user'], ['title', 'Titre', 'text'], ['body', 'Message', 'textarea']],
  set_attribute: [['field', 'Champ (status, source, city, job_title ou attributes.xxx)', 'text'], ['value', 'Valeur', 'text']], add_tag: [['tag', 'Tag', 'text']], remove_tag: [['tag', 'Tag', 'text']],
  create_task: [['title', 'Titre', 'text'], ['taskType', 'Type', 'select', ['call', 'email', 'meeting', 'follow_up', 'quote', 'tracking', 'custom']], ['dueInHours', 'Échéance (heures)', 'number'], ['priority', 'Priorité', 'select', ['low', 'normal', 'high', 'urgent']], ['assigneeId', 'Assigné à', 'user']],
  create_deal: [['name', 'Nom', 'text'], ['value', 'Valeur', 'number']], assign: [], webhook: [['url', 'URL HTTPS', 'text']],
  wait: [['days', 'Jours', 'number'], ['hours', 'Heures', 'number'], ['minutes', 'Minutes', 'number']],
  condition: [['field', 'Champ (status, score, city, email_consent… ; pour un tag : laisser vide)', 'text'], ['operator', 'Opérateur', 'select', ['eq', 'neq', 'gt', 'lt', 'contains', 'not_empty', 'has_tag']], ['value', 'Valeur', 'text']],
  add_to_list: [['listId', 'Liste', 'list']],
  add_points: [['programId', 'Programme de fidélité', 'program'], ['points', 'Points (nombre fixe)', 'number'], ['fromAmount', 'Ou calculer selon le montant payé (barème du programme)', 'bool'], ['reason', 'Motif (visible par le client)', 'text']],
  create_coupon: [['prefix', 'Début du code (ex. KOLOANNIV)', 'text'], ['kind', 'Type de réduction', 'select', ['percent', 'amount']], ['value', 'Valeur (% ou FCFA)', 'number'], ['days', 'Validité (jours)', 'number']], end: [],
};
