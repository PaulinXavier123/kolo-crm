# KOLO CRM — Audit de performance (31 règles)

Date : 17 décembre 2026 · Version auditée : 1.0.0 · Méthode : lecture du code + mesures sur l'appli en marche (en-têtes HTTP, tests Playwright, tests d'intégration).

Légende : ✅ appliquée · 🟡 partielle · ❌ absente · ⚪ sans objet

| # | Règle | Statut | Où (fichier) | Ce que ça coûte à l'utilisateur si absent |
|---|---|---|---|---|
| 1 | Squelettes de chargement | ✅ | `apps/web/components/ui.tsx` (Skeleton, TableSkeleton, CardsSkeleton), `app/globals.css` (.skeleton) | — |
| 2 | Images WebP/AVIF responsive | 🟡 | Démo : URL `fm=webp` (`apps/api/src/db/seed.ts`). Fichiers téléversés : stockés tels quels (`modules/files.ts`) | Une photo produit ou landing en JPG de 3 Mo met plusieurs secondes à s'afficher en 3G. |
| 3 | Pas d'appels API en double | ✅ | `apps/web/app/providers.tsx` (React Query, staleTime 30 s), `lib/hooks.ts` (useMe, useMeta partagés) | — |
| 4 | Debounce recherche / autocomplétion | ✅ | `lib/hooks.ts` (useDebounced 250 ms), `components/Shell.tsx`, `components/RecordForm.tsx` (RefSelect) | — |
| 5 | API paginée | ✅ | `apps/api/src/lib/resource.ts` (PageQuery : 25 par défaut, 100 max, 400 au-delà — testé) | — |
| 6 | CDN pour les fichiers statiques | ❌ | `infra/nginx/kolo.conf` prêt (cache immuable) mais aucun CDN devant | Chaque visiteur distant d'une landing page télécharge JS/CSS depuis le serveur d'origine. |
| 7 | Tâches lentes en file de jobs | ✅ | `apps/api/src/lib/queue.ts` (BullMQ), `workers/` (campagnes, exports, imports, webhooks, sauvegardes, automatisations) | — |
| 8 | Requêtes N+1 corrigées | ✅ | `lib/resource.ts` (jointures dans la requête de liste), `workers/campaigns.ts` (envoi par lots) | — |
| 9 | Brotli / gzip | ✅ | API : `@fastify/compress` (mesuré : `content-encoding: br`). Web : gzip Next (mesuré). Prod : `infra/nginx/kolo.conf` | — |
| 10 | Cache Redis sur les données chaudes | ✅ | `lib/redis.ts` (cached), `modules/analytics.ts` (tableau de bord), `providers/settings.ts` (connecteurs) | — |
| 11 | Dépendances inutiles supprimées | ✅ | `apps/web/package.json` : 5 dépendances seulement (next, react, react-dom, react-query, police) ; graphiques en SVG maison | — |
| 12 | Timeouts sur les API externes | ✅ | `lib/http.ts` (fetchWithTimeout, 8 s, `AbortSignal.timeout`) utilisé par tous les fournisseurs | — |
| 13 | IA en streaming | ✅ | `modules/ai-routes.ts` (SSE), `lib/api.ts` (streamAI), `components/panels/AiBox.tsx` | — |
| 14 | Interface optimiste | ✅ (v1.1) | `app/(app)/ventes/pipeline/page.tsx` (carte déplacée avant la réponse, retour arrière + message si refus), `components/TaskCheck.tsx` (case « terminée » dans la liste des tâches et les fiches), `components/Shell.tsx` (notifications lues) | — Mesuré : carte déplacée en 28–39 ms avec un serveur simulé à 2 000 ms ; retour arrière vérifié sur erreur 500. |
| 15 | Lazy load des images | ✅ | Landing pages publiques : `loading="lazy"` (`modules/render.ts`) ; l'interface CRM n'affiche pas d'images | — |
| 16 | Requêtes parallèles | ✅ | `Promise.all` (18 usages API, ex. `modules/analytics.ts`, `lib/resource.ts` checkRefs) ; requêtes React Query indépendantes en parallèle | — |
| 17 | Index en base | ✅ | `apps/api/src/db/migrations/*.sql` : 60 index (workspace + colonnes de filtre/tri, GIN plein texte et tags) | — |
| 18 | Traces OpenTelemetry | 🟡 | `Server-Timing` sur chaque réponse (`app.ts`) ; `lib/tracing.ts` vide | Quand un écran ralentit, impossible de savoir si c'est SQL, Redis ou un fournisseur : diagnostic à l'aveugle. |
| 19 | Serveurs proches de la base | ✅ | `infra/docker-compose.yml` : API, worker et PostgreSQL sur le même hôte / réseau | — |
| 20 | Rendu serveur ou au build | 🟡 | Coquille et pages prérendues au build (Next) ; données chargées côté client | Le tableau de bord affiche d'abord des squelettes (≈ 300 ms en local, plus en 3G) avant les chiffres. |
| 21 | Scripts tiers différés | ⚪ | Aucun script tiers (ni analytics, ni chat, ni pixel) | — |
| 22 | JS découpé par page | ✅ | App Router Next (un bundle par route) + `dynamic()` pour les panneaux de fiches | — |
| 23 | Longues listes virtualisées | ❌ | Listes paginées par 25, mais fil de conversation, historique et notifications non virtualisés | Un fil WhatsApp de plusieurs milliers de messages ralentit le défilement sur téléphone d'entrée de gamme. |
| 24 | Pas de SELECT * | ✅ | Colonnes explicites partout (`lib/resource.ts`, modules) — vérifié par recherche | — |
| 25 | Pool de connexions | ✅ | `lib/db.ts` (pg.Pool, 20 max, statement_timeout 15 s) | — |
| 26 | Pas de re-renders inutiles | 🟡 | `useMemo` sur navigation, formulaires, réservation ; état local par composant | Le kanban et l'éditeur de campagne se re-rendent en entier à chaque frappe : saccades possibles sur mobile modeste. |
| 27 | Cache-Control long sur fichiers versionnés | ✅ | `/_next/static` : `public, max-age=31536000, immutable` (mesuré) ; `infra/nginx/kolo.conf` | — |
| 28 | Load balancing | 🟡 | `infra/docker-compose.yml` (`--scale api=N`) + upstream nginx ; une seule instance déployée par défaut | Sans objet tant que l'usage est interne ; à activer si les landing pages reçoivent un fort trafic. |
| 29 | Polices auto-hébergées, 2 graisses, WOFF2 | ✅ | `app/layout.tsx` : Outfit 400 + 600 via `@fontsource` (WOFF2, latin uniquement) | — |
| 30 | Monitoring Core Web Vitals réels | ✅ (v1.1) | `components/WebVitals.tsx` (LCP, FCP, CLS, INP, TTFB via `PerformanceObserver`, sans bibliothèque), `apps/api/src/modules/vitals.ts` (`POST /api/v1/rum`, synthèse p75), migration `002_web_vitals.sql`, onglet *Administration → Vitesse réelle* | — Aucune donnée personnelle (identifiants retirés des chemins), conservation 90 jours. |
| 31 | Tests téléphone lent / 3G | ✅ (v1.1) | `scripts/test-reseau-lent.cjs` (`npm run test:lent`) : CPU ×4, profils 3G et 3G lente, budgets FCP / données visibles / CLS | — Résultat : 5 écrans dans les budgets ; 3G ≈ 1,5–1,9 s, 3G lente ≈ 4,3–6,4 s (cache vide, ≈ 200 Ko). |

## Bilan

- Appliquées : 23 règles (1, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 22, 24, 25, 27, 29, 30, 31).
- Partielles : 2, 18, 20, 26, 28.
- Absentes : 6, 23.

Mise à jour v1.1 (validée par Kolo) : règles 14, 31 puis 30 corrigées, chacune vérifiée avant de passer à la suivante.
- Sans objet : 21.

## Classement des règles absentes ou partielles, de la plus rentable à la moins rentable

| Rang | Règle | Gain | Effort | Pourquoi ce rang |
|---|---|---|---|---|
| 1 | 14 — Interface optimiste | Élevé | Faible (½ j) | Gestes les plus fréquents (pipeline, tâches, notifications) ; aucune dépendance. |
| 2 | 31 — Tests 3G / CPU lent | Élevé | Faible (½ j) | Script Playwright avec throttling CDP ; révèle les vrais goulots pour l'équipe mobile. |
| 3 | 30 — Core Web Vitals réels | Élevé | Faible à moyen (1 j) | API `PerformanceObserver` native + endpoint `/api/v1/rum` ; sans paquet supplémentaire. |
| 4 | 2 — Conversion WebP des images téléversées | Moyen | Moyen (1 j) | Nécessite le paquet `sharp` (installation à valider). Touche landing pages, produits, e-mails. |
| 5 | 18 — OpenTelemetry | Moyen | Moyen (1 j + collecteur) | Paquets `@opentelemetry/*` + collecteur (Jaeger/Grafana Tempo) à héberger. |
| 6 | 20 — Rendu serveur du tableau de bord | Moyen | Élevé (2–3 j) | Gain perçu réel mais refonte de la session côté serveur. |
| 7 | 26 — Mémoïsation kanban et éditeur | Faible à moyen | Faible | À faire avec la règle 14 (mêmes fichiers). |
| 8 | 23 — Virtualisation des fils longs | Faible aujourd'hui | Moyen | Utile quand les conversations dépasseront ~1 000 messages. |
| 9 | 6 — CDN | Faible en interne | Faible techniquement, coût récurrent | Pertinent pour les landing pages publiques à fort trafic. |
| 10 | 28 — Load balancing actif | Faible | Faible (config prête) | Inutile pour une équipe interne ; activer au besoin avec `--scale`. |

**Règles 14, 31 et 30 : faites (v1.1). Les autres restent en attente de validation.**
