# KOLO CRM

**Toutes vos relations clients. Un seul espace.** — CRM, marketing et service client propriétaires de Kolo Brand Studio.
Sans abonnement logiciel, sans facturation par utilisateur, sans module bloqué.

- Interface : Next.js 16 + React 19 + Tailwind 4, police Outfit, charte Kolo (noir, blanc, lavande, rose, sauge, gris clair).
- API : Fastify 5 + TypeScript, REST versionnée `/api/v1`, documentation OpenAPI sur `/api/docs`.
- Données : PostgreSQL 16 (recherche plein texte), Redis 7 (cache, limitation de débit, files BullMQ).
- Workers : campagnes, automatisations, webhooks, imports/exports, sauvegardes chiffrées.

**En ligne gratuitement (GitHub Pages + Supabase) : https://paulinxavier123.github.io/kolo-crm/ — [fonctionnement](docs/HEBERGEMENT-GITHUB-SUPABASE.md).**

**Mettre en ligne sur Vercel (tout-en-un, avec une base Neon) : [guide pas à pas](docs/DEPLOIEMENT-VERCEL.md).** Le mode serveur (Docker, section C) reste disponible.

Documentation : [Architecture](docs/ARCHITECTURE.md) · [Sécurité](docs/SECURITE.md) · [Sauvegarde et reprise](docs/SAUVEGARDE.md) · [Intégrations](docs/INTEGRATIONS.md) · [Guide utilisateur et administrateur](docs/GUIDE.md) · [Audit de performance](docs/AUDIT-PERFORMANCE.md) · [Journal des versions](CHANGELOG.md)

---

## A. Lancer la démo sur un ordinateur (développement)

### Étape 1 — Prérequis
- Node.js 22 ou plus récent
- PostgreSQL 16 et Redis 7 (installés localement, ou via Docker)

Avec Docker, une seule commande suffit :

```bash
docker run -d --name kolo-pg -e POSTGRES_DB=kolo_crm -e POSTGRES_USER=kolo -e POSTGRES_PASSWORD=kolo_dev_pw -p 5432:5432 postgres:16-alpine
```

```bash
docker run -d --name kolo-redis -p 6379:6379 redis:7-alpine
```

### Étape 2 — Installer les dépendances

```bash
npm install
```

### Étape 3 — Créer les tables et le jeu de démonstration (données fictives)

```bash
npm run migrate
```

```bash
npm run seed:demo
```

### Étape 4 — Démarrer les trois processus (trois terminaux)

```bash
npm run dev:api
```

```bash
npm run dev:worker
```

```bash
npm run dev:web
```

### Étape 5 — Se connecter
Ouvrir http://localhost:3000

| Profil | E-mail | Mot de passe |
|---|---|---|
| Administrateur principal | admin@kolo.local | KoloDemo2026! |
| Commercial | commercial@kolo.local | KoloDemo2026! |
| Responsable marketing | marketing@kolo.local | KoloDemo2026! |
| Chargée de clientèle | client@kolo.local | KoloDemo2026! |
| Analyste | analyste@kolo.local | KoloDemo2026! |
| Lecture seule | lecture@kolo.local | KoloDemo2026! |

Pour repartir d'une démo propre à tout moment (refusé si `NODE_ENV=production`) :

```bash
npm run reset:demo
```

Sans clés de fournisseurs, les envois (e-mail, SMS, WhatsApp, paiements) passent en **mode bac à sable** : ils sont journalisés et simulés, rien ne part réellement. L'assistant IA répond en **mode démonstration**.

### Étape 6 — Vérifier

```bash
npm test
```

22 tests : 12 unitaires (devis, segments, CSV, rendu sécurisé des e-mails, chiffrement, TOTP, RBAC) et 10 d'intégration contre l'API en marche (authentification, CSRF, pagination, cycle de vie d'un contact, validation, droits en lecture seule, intégrité du journal d'audit, vitesse réelle, OpenAPI).

Test sur téléphone lent et réseau 3G (règle 31) :

```bash
npm run test:lent        # prérequis : npm i -D playwright && npx playwright install chromium
```

---

## B. Parcours de démonstration (15 minutes)

1. **Accueil** : indicateurs commerciaux, marketing et service client. Cliquer sur *Personnaliser* pour ajouter, déplacer, redimensionner ou retirer un widget, puis *Enregistrer*.
2. **CRM → Contacts** : créer un contact, ouvrir sa fiche, enregistrer le consentement e-mail, ajouter une note, puis *Convertir en opportunité*.
3. **Ventes → Pipeline** : glisser la carte d'une étape à l'autre (ou utiliser le menu *Déplacer vers…* sur mobile). Passer en *Perdu* demande un motif ; *Gagné* met à jour le chiffre d'affaires signé.
4. **Ventes → Devis** : ajouter des lignes, remise et TVA 18 %, puis afficher la version imprimable/PDF.
5. **CRM → Segments** : combiner ET/OU/NON (ex. ville = Abidjan ET tag = VIP), prévisualiser le nombre de contacts, enregistrer.
6. **Campagnes** : ouvrir la campagne de démonstration, modifier les blocs, basculer l'aperçu mobile/ordinateur, envoyer un test, puis lancer l'envoi A/B (bac à sable) et consulter les statistiques.
7. **Automatisations** : ouvrir le scénario « Bienvenue — demande d'audit », ajouter une étape (délai, condition, e-mail, tâche, webhook) et l'activer.
8. **Formulaires et pages** : ouvrir la landing page publique http://localhost:3000/p/audit-offert et remplir son formulaire « Demande d'audit » : un contact est créé, le scénario se déclenche.
9. **Conversations** : répondre à un message WhatsApp, ajouter une note interne, attribuer à un collègue.
10. **Service client** : traiter un ticket, observer l'échéance SLA, consulter la base de connaissances.
11. **E-commerce / Fidélisation** : commandes, liens de paiement (sandbox), coupons et cartes wallet.
12. **Assistant IA** : demander une relance ou un résumé ; la réponse s'affiche en continu.
13. **Analytics** : rapports par commercial, source et prestation ; export XLSX en arrière-plan.
14. **Administration** : utilisateurs et rôles, clés API, webhooks signés, santé système, sauvegarde manuelle, vérification de la chaîne d'audit.
15. Se reconnecter en `lecture@kolo.local` : les boutons de création disparaissent et l'API refuse toute écriture (403).

---

## C. Mise en production (serveur Linux)

### Étape 1 — Serveur
Un VPS de 4 vCPU / 8 Go dans une région proche de vos utilisateurs, avec Docker et le plugin compose installés, et un nom de domaine pointant vers lui (ex. `crm.kolobrandstudio.com`).

### Étape 2 — Récupérer le code et créer la configuration

```bash
cp .env.example .env
```

Compléter `.env`. Deux valeurs sont obligatoires :
- `POSTGRES_PASSWORD` : `openssl rand -base64 24`
- `ENCRYPTION_KEY` : `openssl rand -hex 32`, **à conserver aussi hors du serveur** (coffre-fort de mots de passe) : sans elle, les sauvegardes et les secrets des connecteurs sont illisibles.

### Étape 3 — Construire et démarrer

```bash
docker compose -f infra/docker-compose.yml up -d --build
```

### Étape 4 — Créer les tables et le compte administrateur (sans données de démo)

```bash
docker compose -f infra/docker-compose.yml run --rm migrate
```

```bash
docker compose -f infra/docker-compose.yml run --rm api node --import tsx src/db/seed.ts
```

Le mot de passe initial s'affiche une seule fois (ou celui de `SEED_ADMIN_PASSWORD`). À la première connexion : changer le mot de passe et activer la MFA (*Mon compte*).

### Étape 5 — HTTPS
Installer un certificat (certbot sur l'hôte, ou un CDN/proxy TLS devant nginx). Le CRM n'est jamais exposé en HTTP simple en production.

### Étape 6 — Connecter les fournisseurs
*Intégrations* dans l'interface : SMTP/Brevo, Orange SMS ou Twilio, WhatsApp Business Platform, CinetPay ou Stripe, Anthropic. Chaque connecteur a un bouton *Tester*. Détails : [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

### Étape 7 — Sauvegardes hors site
Planifier `infra/backup-offsite.sh` toutes les 15 minutes (cron), puis tester une restauration : [docs/SAUVEGARDE.md](docs/SAUVEGARDE.md).

---

## D. Rendu (captures)

`docs/captures/` : connexion, accueil, contacts, fiche contact, pipeline, prévisions, segments, éditeur de campagne, scénario d'automatisation, conversations, tickets, analytics, assistant IA, intégrations, administration, et deux vues mobiles.
