# Journal des versions

## 1.2.0 — Hébergement Vercel

- Tout le CRM sur un seul projet Vercel : le moteur Fastify tourne dans une fonction (`apps/web/pages/api/[[...path]].ts`), même domaine que l'interface.
- Base Neon (PostgreSQL) ; migrations et compte administrateur exécutés à chaque construction (`npm run build:vercel`).
- File de tâches en PostgreSQL (table `jobs`) traitée après chaque requête et chaque minute par Vercel Cron (`/api/cron/tick`, `/api/cron/daily`, protégés par `CRON_SECRET`). BullMQ reste utilisé en mode serveur.
- Fichiers stockés en base sur Vercel (`file_blobs`), Redis facultatif (`kv_store` pour les valeurs temporaires).
- Adresse publique détectée sur Vercel ; messages d'erreur explicites si la base ou une variable manque.
- Clé de chiffrement : toute valeur aléatoire d'au moins 32 caractères ; mot de passe administrateur jamais écrit dans les journaux.
- Construction avec webpack (`next build --webpack`) pour compiler le moteur avec l'interface.
- Retirés : configuration Netlify et Render.

## 1.1.0 — 17 décembre 2026
- Performance (règles validées par Kolo) :
  - 14 : interface optimiste sur le pipeline, les tâches (nouvelle case « terminée ») et les notifications, avec retour arrière en cas d'erreur.
  - 31 : `npm run test:lent` (CPU ×4, 3G et 3G lente, budgets).
  - 30 : mesure de la vitesse réelle (Core Web Vitals) et onglet *Administration → Vitesse réelle*.
- Pipeline : le glisser-déposer ne bloque plus quand la carte est lâchée sur un élément d'une autre carte.
- Déploiement : Netlify (interface) + Render (moteur) avec `render.yaml`, `apps/web/netlify.toml`, `scripts/verifier-deploiement.sh`.
- Correctif : l'image Docker embarque maintenant le client PostgreSQL 16, sans lequel les sauvegardes échouaient.
- Démo en ligne : les comptes de démonstration prennent le mot de passe défini à l'installation.

## 1.0.1 — 17 décembre 2026
- Correctif sécurité : la vérification du journal d'audit échouait dès qu'une entrée avait plusieurs métadonnées (PostgreSQL réordonne les clés jsonb). Empreinte désormais calculée sur un JSON canonique ; écritures sérialisées par verrou transactionnel (aucune fourche sous écritures simultanées).
- Sauvegardes chiffrées toutes les 15 min par défaut (`BACKUP_CRON`), outil de restauration `npm run restore` (vérification d'intégrité, restauration transactionnelle).
- Pipeline : glisser-déposer fiabilisé et menu accessible « Déplacer vers… » (clavier, mobile).
- Infrastructure : Dockerfiles, docker-compose, nginx (compression, cache immuable, SSE), copie hors site, CI GitHub Actions.
- 21 tests automatisés (unitaires + intégration), documentation complète, audit de performance des 31 règles.

## 1.0.0 — 16 décembre 2026
- Première version : 26 modules du cahier des charges, API `/api/v1` + OpenAPI, interface aux couleurs Kolo, workers, jeu de démonstration fictif.
