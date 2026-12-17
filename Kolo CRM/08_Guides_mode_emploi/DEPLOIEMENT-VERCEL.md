# Mettre KOLO CRM en ligne sur Vercel

Tout le CRM tourne dans **un seul projet Vercel** : l'interface, le moteur (API), les tâches automatiques et
le stockage des fichiers. La base de données est une base **Neon** (PostgreSQL), créée depuis Vercel en quelques clics.
Aucun serveur à gérer, aucun Redis à créer.

Durée : environ 20 minutes, dont 5 à 8 minutes de construction.

## Comment ça marche

| Élément | Où il tourne |
|---|---|
| Interface (Next.js) | Vercel |
| Moteur (API Fastify) | Fonction Vercel `apps/web/pages/api/[[...path]].ts`, même adresse que l'interface |
| Tâches de fond (envois, exports, automatisations, webhooks) | File stockée dans la base, traitée juste après chaque action et chaque minute par Vercel Cron |
| Base de données | Neon (PostgreSQL 16), région Frankfurt |
| Fichiers (pièces jointes, exports) | Dans la base (table `file_blobs`) |
| Sauvegardes | Neon : historique des modifications, restauration à une minute précise |
| Migrations et compte administrateur | Exécutés à chaque construction (`npm run build:vercel`) |

## Avant de commencer : 4 valeurs à préparer

| Variable | Valeur |
|---|---|
| `ENCRYPTION_KEY` | Au moins 32 caractères aléatoires, sans espace. Mac/Linux : `openssl rand -hex 32`. **Gardez-en une copie hors de Vercel** : sans elle, les secrets des connecteurs sont illisibles. |
| `CRON_SECRET` | Une autre valeur aléatoire (`openssl rand -hex 16`). Vercel l'envoie à chaque tâche planifiée ; personne d'autre ne peut les déclencher. |
| `SEED_ADMIN_EMAIL` | L'e-mail de l'administrateur. |
| `SEED_ADMIN_PASSWORD` | 12 caractères minimum, avec majuscules, minuscules et chiffres. Jamais écrit dans le dépôt ni dans les journaux. |

## Étape 1 — Compte Vercel

1. Allez sur vercel.com → **Sign up** → **Continue with GitHub**.
2. Choisissez l'offre **Pro** (essai gratuit de 14 jours, puis environ 20 $/mois — à vérifier sur la page des tarifs).
   Elle est nécessaire : l'offre gratuite (Hobby) est réservée à un usage personnel non commercial,
   et n'autorise qu'une tâche planifiée par jour (le CRM en a besoin d'une par minute ; avec Hobby, le déploiement est refusé).

## Étape 2 — Importer le projet

1. **Add New… → Project**, puis **Import** à côté de `kolo-crm`
   (si le dépôt n'apparaît pas : **Adjust GitHub App Permissions** et autorisez-le).
2. **Root Directory** : cliquez **Edit** et choisissez **`apps/web`**. C'est le seul réglage de construction à changer :
   le reste vient de `apps/web/vercel.json`.
3. Dépliez **Environment Variables** et ajoutez les 4 valeurs préparées ci-dessus.
4. Cliquez **Deploy**.

La première construction **échoue** avec le message « Aucune base de données… » : c'est normal, la base n'existe pas encore.

## Étape 3 — Créer la base Neon

1. Dans le projet, onglet **Storage** → **Create Database** → **Neon** → **Continue**.
2. Région : **Frankfurt (eu-central-1)**, la même que les fonctions du CRM (`fra1`). Offre : gratuite pour commencer.
3. **Connect Project** : cochez au moins **Production**. Pour **Preview**, laissez l'option qui crée une branche de base
   par aperçu : ainsi les essais ne touchent jamais les vraies données.
4. Vercel ajoute seul `DATABASE_URL` et `DATABASE_URL_UNPOOLED` au projet.

## Étape 4 — Relancer le déploiement

1. Onglet **Deployments** → le déploiement en échec → menu **⋯** → **Redeploy**.
2. Dans le journal de construction, vous devez voir :
   ```
   ✔ migration 001_schema.sql
   ✔ migration 002_web_vitals.sql
   ✔ migration 003_serverless.sql
   Base à jour.
   Administrateur : …
   Mot de passe initial : celui de SEED_ADMIN_PASSWORD (non affiché)
   ```
3. Quand le statut passe à **Ready**, ouvrez l'adresse du projet suivie de `/health` : la page affiche `{"ok":true}`.

## Étape 5 — Se connecter et sécuriser

1. Ouvrez l'adresse du projet (ex. `https://kolo-crm.vercel.app`) et connectez-vous avec l'e-mail et le mot de passe de l'étape 1.
2. **Mon compte** : changez le mot de passe et activez la double authentification.
3. **Administration → Supervision** : « Hébergement vercel », files de tâches à zéro échec.
4. Facultatif, depuis un terminal : `bash scripts/verifier-deploiement.sh https://kolo-crm.vercel.app` (8 contrôles).

## Étape 6 — Vérifier les tâches planifiées

**Settings → Cron Jobs** doit lister `/api/cron/tick` (chaque minute) et `/api/cron/daily` (chaque nuit à 2 h UTC).
Bouton **Run** pour tester : la réponse contient `"ok":true`.

## Étape 7 — Votre domaine (facultatif)

**Settings → Domains** → ajoutez par exemple `crm.kolobrandstudio.com` et suivez les instructions DNS.
Ajoutez ensuite `APP_URL=https://crm.kolobrandstudio.com` dans les variables, puis **Redeploy**
(cette adresse sert dans les e-mails : invitations, liens de suivi, désinscription).

## Étape 8 — Fournisseurs (quand vous êtes prêt)

Variables à ajouter puis **Redeploy** : `ANTHROPIC_API_KEY` (IA), `SMTP_URL` ou `BREVO_API_KEY` (e-mails),
`ORANGE_SMS_*` ou `TWILIO_*` (SMS), `WHATSAPP_*` et `META_APP_SECRET`, `CINETPAY_*`, `STRIPE_*`.
Détails : [INTEGRATIONS.md](INTEGRATIONS.md). Sans clé, chaque connecteur reste en mode « bac à sable » journalisé.

## Si quelque chose échoue

| Message dans le journal | Cause et solution |
|---|---|
| « Aucune base de données… » | Étape 3 pas encore faite, ou base non connectée à l'environnement Production. |
| « Configuration invalide : ENCRYPTION_KEY » | Clé trop courte ou avec un espace : 32 caractères minimum. |
| « ENCRYPTION_KEY doit être définie en production » | Variable absente. |
| « Ajoutez SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD… » | Variables absentes au premier déploiement. |
| « SEED_ADMIN_PASSWORD refusé » | Mot de passe trop faible. |
| Message indiquant que l’offre Hobby limite les tâches planifiées (cron) à une par jour | Passez le projet en offre Pro (étape 1). |
| Page `/api/cron/tick` → 503 « CRON_SECRET manquante » | Ajoutez `CRON_SECRET`, puis **Redeploy**. |

## Limites à connaître

- **Taille des fichiers** : Vercel limite le corps d'une requête à 4,5 Mo. Les pièces jointes et imports au-delà sont refusés
  (la limite du CRM sur serveur est de 15 Mo).
- **Fichiers dans la base** : simple et sauvegardé avec elle, mais la base gratuite Neon est limitée en taille.
  Surveillez **Administration → Supervision → Taille de la base**.
- **Tâches différées** (relance « dans 2 jours » d'une automatisation) : exécutées à la minute près par Vercel Cron.
- **Limitation de débit** : comptée par instance de fonction (sans Redis). Pour une limite globale stricte,
  ajoutez une base Upstash Redis (Storage → Upstash) : le CRM l'utilise automatiquement si `REDIS_URL` est défini.
- **Sauvegardes** : assurées par Neon (durée de l'historique selon l'offre Neon, à vérifier). Pour une copie
  hors de Neon, voir [SAUVEGARDE.md](SAUVEGARDE.md).

## Coûts indicatifs (à vérifier sur les sites des fournisseurs)

| Service | Offre | Coût |
|---|---|---|
| Vercel | Pro | environ 20 $/mois par membre |
| Neon | Gratuite pour démarrer, puis offre payante selon le volume | 0 $ puis à l'usage |

## L'ancien service Render

Si vous aviez créé `kolo-api`, `kolo-db` et `kolo-redis` sur Render, supprimez-les depuis le tableau de bord Render
(chaque service → **Settings** → **Delete**) pour arrêter leur facturation. Retirer les fichiers du dépôt ne les supprime pas.
