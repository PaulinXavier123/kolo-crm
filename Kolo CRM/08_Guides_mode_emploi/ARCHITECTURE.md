# Architecture technique

## Vue d'ensemble

```
Navigateur ──HTTPS──► nginx ──► web (Next.js, interface)
                         └────► api (Fastify, /api /public /t /u /p) ──► PostgreSQL 16
                                                                   └──► Redis 7 ◄── worker (BullMQ)
```

Le tout est un **monolithe modulaire** (recommandé par le cahier des charges §33) : un seul code d'API découpé en modules métiers, un worker qui partage ce code, une interface séparée.

## Écart assumé par rapport au cahier des charges

| Recommandé | Retenu | Raison |
|---|---|---|
| NestJS | **Fastify 5** + modules TypeScript | Même langage et même découpage par domaine, démarrage plus rapide et moins de couches. Migration vers NestJS possible module par module si l'équipe le souhaite. |
| WebSockets | **Interrogation périodique** (conversations, notifications : 15 à 30 s via React Query) | Fonctionne derrière tout proxy et tout réseau mobile. Les WebSockets restent une évolution prévue. |
| Stockage S3 | **Disque local** (`STORAGE_DIR`, volume Docker) | Pas de dépendance cloud au démarrage. Le module `files.ts` isole l'accès pour passer à S3/MinIO. |

## Modules de l'API (`apps/api/src/modules`)

| Fichier | Domaines (services du §33) |
|---|---|
| `auth.ts` | Identity : connexion, OTP, MFA TOTP, réinitialisation, invitations, sessions |
| `crm.ts`, `resources.ts`, `audience.ts`, `segment-sql.ts` | Contacts, entreprises, listes, segments, scoring, doublons/fusion, consentements |
| `sales.ts`, `quote-math.ts` | Pipelines, opportunités, tâches, prévisions, devis |
| `marketing.ts`, `render.ts` | Campagnes e-mail/SMS/WhatsApp, modèles, formulaires, landing pages, suivi clics/ouvertures, désinscription |
| `automation.ts` | Scénarios (graphe d'étapes validé) |
| `service.ts` | Conversations, tickets, SLA, base de connaissances, rendez-vous |
| `commerce.ts` | Produits, commandes, paiements, fidélité, wallet |
| `analytics.ts` | Tableaux de bord et rapports (cache Redis) |
| `ai-routes.ts` | Assistant IA en streaming, gouvernance |
| `admin.ts` | Utilisateurs, rôles, audit, paramètres, clés API, webhooks, intégrations, santé, sauvegardes |
| `files.ts`, `csv.ts`, `notify.ts` | Fichiers, import/export, notifications |

`lib/resource.ts` est un moteur générique (42 ressources) : validation zod, pagination, filtres, tri, recherche, archivage, isolation par espace de travail, audit. `GET /api/v1/meta/resources` expose ce schéma ; l'interface génère listes et formulaires à partir de lui.

## Workers (`apps/api/src/workers`)

Files BullMQ : `events`, `messaging`, `automation`, `webhooks`, `exports`, `maintenance`. Reprises avec backoff exponentiel, idempotence par clé d'événement, journal d'exécution par scénario, maintenance (SLA, rappels, expiration, sauvegarde planifiée).

## Données

- Toutes les tables portent `workspace_id` (isolation même avec une seule organisation), `id` UUID, `created_at`, `updated_at`.
- Migrations SQL versionnées dans `apps/api/src/db/migrations`, appliquées par `npm run migrate`.
- `audit_logs` est en ajout seul (trigger qui refuse UPDATE/DELETE) et chaîné par empreintes SHA-256 sur un JSON canonique.

## Architecture hybride

| Données | Source de vérité | Copie privée |
|---|---|---|
| Base PostgreSQL (tout le CRM) | Serveur cloud principal | Sauvegardes chiffrées toutes les 15 min copiées hors site (`infra/backup-offsite.sh`), restaurables sur le serveur privé de secours |
| Fichiers | Volume `files` du serveur principal | Synchronisation rclone/S3 vers le stockage privé |
| Secrets | `.env` + table `integrations` (chiffrée) | `ENCRYPTION_KEY` gardée hors serveur |

Règle : **une seule base modifiable à la fois**. Le site privé est en lecture/secours ; on ne bascule l'écriture qu'après restauration et arrêt du site principal. Pour un RPO inférieur à 15 min, ajouter une réplication PostgreSQL en flux (standby en lecture seule) vers le site privé.

## Environnements

Développement (`npm run dev:*`, données de démo fictives), test (CI GitHub Actions, base jetable), préproduction et production (même `docker-compose`, `.env` différents). Aucune donnée réelle n'est copiée hors production ; `reset-demo.sh` refuse de tourner avec `NODE_ENV=production`.
