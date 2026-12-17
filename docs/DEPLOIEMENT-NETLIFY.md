# Héberger KOLO CRM avec Netlify

## Ce que Netlify peut et ne peut pas héberger

Netlify héberge très bien **l'interface** (Next.js, CDN mondial, HTTPS automatique). En revanche, il ne peut pas faire tourner ce qui doit fonctionner en continu :
- l'**API** (connexions maintenues, flux de l'assistant IA, webhooks entrants) ;
- le **worker** qui envoie les campagnes, exécute les automatisations et fait les sauvegardes toutes les 15 min ;
- **PostgreSQL** (les données) et **Redis** (files de tâches).

Les fonctions Netlify s'arrêtent au bout de quelques secondes et ne gardent rien sur disque : y loger le moteur du CRM ferait perdre des envois et des automatisations.

**Architecture retenue :**

```
Utilisateurs ──HTTPS──► Netlify (interface, CDN)          crm.kolobrandstudio.com
                           │  /api, /public, /t, /u, /p relayés
                           ▼
                        Render, Francfort (moteur)         kolo-api.onrender.com
                           ├─ API + worker (un conteneur, disque 5 Go : fichiers et sauvegardes)
                           ├─ PostgreSQL 16 managé
                           └─ Redis managé
```

Pour l'équipe, tout passe par l'adresse Netlify : une seule URL, mêmes cookies, aucune configuration CORS. Render a été choisi parce qu'il déploie tout le moteur depuis le fichier `render.yaml` du dépôt. Autre option : un VPS avec `infra/docker-compose.yml`, moins cher mais à administrer vous-même.

## Ce dont vous avez besoin (comptes au nom de Kolo Brand Studio)

1. Un compte **GitHub** avec un dépôt privé contenant ce code.
2. Un compte **Render** (render.com), avec un moyen de paiement : PostgreSQL, Redis et le disque sont payants.
3. Un compte **Netlify** (netlify.com) : l'offre gratuite suffit pour un usage interne.
4. Facultatif : le domaine `crm.kolobrandstudio.com` (enregistrement DNS chez votre registraire).

Coût indicatif : Netlify 0 $ ; Render (API Starter, PostgreSQL, Redis, disque 5 Go) environ 25 à 35 $ par mois. À vérifier sur render.com/pricing au moment de souscrire. S'y ajoutent les envois (e-mail, SMS, WhatsApp) et l'IA, facturés à l'usage par chaque fournisseur.

## Étape 1 — Mettre le code sur GitHub
Créer un dépôt **privé** `kolo-crm` et y pousser le dossier complet. Le fichier `.gitignore` exclut déjà `.env`, `node_modules`, les sauvegardes et les fichiers téléversés.

## Étape 2 — Préparer les secrets (une seule fois)
Sur votre ordinateur :
```bash
openssl rand -hex 32
```
Gardez cette valeur (`ENCRYPTION_KEY`) dans votre coffre-fort de mots de passe : sans elle, aucune sauvegarde ne peut être restaurée. Choisissez aussi un mot de passe administrateur fort (`SEED_ADMIN_PASSWORD`).

## Étape 3 — Déployer le moteur sur Render
1. Render → **New → Blueprint** → choisir le dépôt `kolo-crm`. Render lit `render.yaml` et propose 3 ressources : `kolo-api`, `kolo-redis`, `kolo-db`.
2. Renseigner les variables demandées :
   - `ENCRYPTION_KEY` : la valeur de l'étape 2.
   - `APP_URL` et `API_PUBLIC_URL` : l'adresse Netlify. Mettez provisoirement `https://kolo-crm.netlify.app`, à corriger à l'étape 5.
   - `SEED_ADMIN_EMAIL` : l'e-mail de l'administrateur principal.
   - `SEED_ADMIN_PASSWORD` : le mot de passe fort de l'étape 2.
   - `KOLO_DEMO` : `false` pour la production. Mettez `true` seulement pour une instance de démonstration, avec des données fictives ; tous les comptes de démo utilisent alors `SEED_ADMIN_PASSWORD`.
   - Clés des fournisseurs : à laisser vides pour l'instant (mode bac à sable).
3. **Apply**. Le premier démarrage applique les migrations, crée l'organisation et l'administrateur, lance le worker puis l'API.
4. Noter l'URL du service, par exemple `https://kolo-api.onrender.com`, et vérifier qu'elle répond : `https://kolo-api.onrender.com/ready` doit renvoyer `{"ok":true}`.

## Étape 4 — Déployer l'interface sur Netlify
1. Netlify → **Add new site → Import an existing project** → GitHub → `kolo-crm`.
2. Réglages de build :
   - **Base directory** : laisser vide.
   - **Package directory** : `apps/web`.
   - Commande et dossier publié : lus dans `apps/web/netlify.toml`.
3. **Environment variables** : ajouter `API_INTERNAL_URL` = `https://kolo-api.onrender.com`. Sans cette variable, le build s'arrête volontairement avec un message clair.
4. **Deploy**. Netlify installe le runtime Next.js automatiquement.

## Étape 5 — Relier les deux et le domaine
1. Si vous utilisez un domaine : Netlify → **Domain management** → ajouter `crm.kolobrandstudio.com`, puis suivre l'instruction DNS (un enregistrement CNAME). Le certificat HTTPS est automatique.
2. Sur Render, mettre `APP_URL` et `API_PUBLIC_URL` sur l'adresse définitive. Render redéploie seul.
3. Vérifier l'ensemble :
```bash
bash scripts/verifier-deploiement.sh https://crm.kolobrandstudio.com https://kolo-api.onrender.com
```
8 contrôles : API, base, Redis, interface, relais de l'API, documentation, HTTPS, cache et compression.

## Étape 6 — Première connexion
Se connecter avec `SEED_ADMIN_EMAIL`, activer la MFA (*Mon compte*), puis inviter l'équipe (*Administration → Utilisateurs*). Il n'y a aucun coût par utilisateur.

## Étape 7 — Brancher les fournisseurs
Ils se configurent dans *Intégrations* ou dans les variables Render : SMTP ou Brevo, Orange SMS, WhatsApp, CinetPay et Anthropic (voir `docs/INTEGRATIONS.md`). Adresses à déclarer chez les fournisseurs (webhooks) :
- WhatsApp (Meta) : `https://crm.kolobrandstudio.com/api/v1/hooks/whatsapp`
- Stripe : `https://crm.kolobrandstudio.com/api/v1/hooks/stripe`
- CinetPay : `https://crm.kolobrandstudio.com/api/v1/hooks/cinetpay`

## Sauvegardes dans cette architecture
- Render PostgreSQL fait ses propres sauvegardes, avec restauration à un instant donné selon l'offre.
- Le worker KOLO produit en plus une sauvegarde chiffrée toutes les 15 min sur le disque Render (`/data/backups`).
- Pour une copie hors de Render, recommandée par le cahier des charges, planifier `infra/backup-offsite.sh` sur une machine de Kolo, ou ajouter un stockage S3. Voir `docs/SAUVEGARDE.md`.

## Limites connues de l'hébergement Netlify + Render
- **Assistant IA** : le relais Netlify peut regrouper le flux. La réponse arrive alors d'un bloc au lieu de s'afficher mot à mot ; elle reste correcte. À vérifier au premier déploiement.
- **API + worker dans un seul conteneur** : c'est voulu, car ils partagent le disque des fichiers. Pour passer à plusieurs instances, il faudra d'abord déplacer les fichiers vers un stockage S3.
- **Version de Next.js** : Next.js 16 sur Netlify est à valider lors du premier build. En cas d'incompatibilité du runtime, l'interface peut aussi tourner sur Render avec `infra/Dockerfile.web`.
- **Premier build non testé ici** : je n'ai pas pu exécuter le build Docker ni un déploiement réel depuis cet environnement (pas de démon Docker, pas d'accès à vos comptes). La configuration est vérifiée sur sa syntaxe, et le build Next.js en mode Netlify a été testé localement.
