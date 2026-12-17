# Intégrations et fournisseurs

Chaque connecteur se configure dans *Intégrations* (secrets chiffrés en base) ou par variables d'environnement (`.env.example`), se teste avec le bouton *Tester*, et peut être remplacé sans toucher au reste du CRM. Sans configuration, il fonctionne en **bac à sable** : l'envoi est simulé et journalisé.

| Domaine | Fournisseurs pris en charge | Ce qu'il faut obtenir | Statut |
|---|---|---|---|
| E-mail | SMTP (tout relais), API Brevo | Domaine d'envoi avec SPF, DKIM, DMARC ; identifiants SMTP ou clé API | Implémenté, testé en bac à sable |
| SMS | Orange SMS API (Côte d'Ivoire), Twilio | Compte Orange Developer + nom d'expéditeur validé, ou compte Twilio | Implémenté, testé en bac à sable |
| WhatsApp | WhatsApp Business Platform (Cloud API Meta) | Compte Meta Business vérifié, numéro, jeton permanent, modèles approuvés ; webhook `https://VOTRE-DOMAINE/api/v1/hooks/whatsapp` | Implémenté (envoi, modèles, réception signée) |
| Paiements | CinetPay (Mobile Money, cartes — CI), Stripe | Compte marchand, clés, URL de notification | Liens de paiement + notifications (signature Stripe vérifiée, statut CinetPay revérifié par API) ; aucune carte stockée |
| IA | Anthropic (modèle `claude-opus-5-5` par défaut, `AI_MODEL`) | Clé API | Streaming, masquage des données, mode démo sans clé |
| Automatisation externe | Make, n8n, Zapier | Clé API KOLO (*Administration → Clés API*) + webhooks sortants | Via API REST et webhooks signés |
| Agenda | Google Calendar, Microsoft 365 | — | **Non implémenté** (réservation interne fonctionnelle) |
| Signature électronique | Yousign, DocuSign… | — | **Non implémenté** (devis PDF + acceptation horodatée) |
| Push mobile / Wallet | FCM, APNs, Apple/Google Wallet | Certificats développeur | **Partiel** : enregistrement des abonnements push, pop-ups, coupons/cartes avec QR code signé ; l'envoi effectif des notifications push (Web Push/FCM) et les fichiers Apple/Google Wallet restent à développer |
| Téléphonie | VoIP (Twilio Voice, 3CX…) | — | **Partiel** : journal d'appels et notes ; pas de numérotation intégrée |
| Boutiques | WooCommerce, Shopify | — | Via API `/api/v1/orders` et événements ; pas de connecteur clé en main |

## API REST
- Base : `/api/v1`, documentation interactive : `/api/docs` (OpenAPI 3).
- Authentification machine : `Authorization: Bearer kolo_…` (clé API à portée limitée).
- Pagination `page` / `pageSize` (100 max), filtres `filter[champ]=valeur`, tri `sort=colonne:asc`, recherche `q`.
- Écritures idempotentes avec l'en-tête `Idempotency-Key`.

## Webhooks sortants
Événements : `contact.created`, `contact.updated`, `company.created`, `deal.created`, `deal.updated`, `deal.won`, `deal.lost`, `campaign.sent`, `email.delivered`, `email.clicked`, `form.submitted`, `meeting.booked`, `payment.succeeded`, `order.created`, `ticket.created`.

Vérification côté récepteur :
```js
const [t, v1] = req.headers['x-kolo-signature'].split(',').map((p) => p.split('=')[1]);
const ok = crypto.createHmac('sha256', SECRET).update(`${t}.${rawBody}`).digest('hex') === v1
  && Math.abs(Date.now() / 1000 - Number(t)) < 300;   // refuser les messages de plus de 5 min
```
Dédoublonner avec `x-kolo-delivery`. Les échecs sont retentés automatiquement puis rejouables dans l'administration.

## Coûts à prévoir (hors CRM)
Hébergement (VPS 4 vCPU/8 Go), nom de domaine, relais e-mail au volume, SMS au message, conversations WhatsApp selon la grille Meta, commissions de paiement, IA à l'usage. L'écran *Intégrations* affiche le statut et une estimation de coût par connecteur.
