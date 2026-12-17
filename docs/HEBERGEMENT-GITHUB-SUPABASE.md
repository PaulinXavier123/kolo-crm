# Hébergement gratuit : GitHub Pages + Supabase

Adresse du CRM : https://paulinxavier123.github.io/kolo-crm/

| Partie | Où | Détail |
|---|---|---|
| Interface | GitHub Pages, branche `gh-pages` | Export statique de `apps/web` (`node apps/web/scripts/build-static.mjs`), sous-chemin `/kolo-crm` |
| API | Supabase Edge Function `kolo` (Francfort) | Charge `apps/api/dist-edge/kolo-api.js` depuis GitHub, version figée par commit |
| Base | Supabase Postgres, projet `mhucajlqxtjscztbzfuq` | Migrations appliquées au démarrage de la fonction, sous verrou |
| Tâches | `pg_cron` + `pg_net` | `kolo-tick` chaque minute, `kolo-daily` à 2 h, nettoyage des réponses HTTP |
| Secrets | table `kolo_private.settings` | `ENCRYPTION_KEY` et `CRON_SECRET` générés dans la base ; schéma non exposé par l'API de données |

## Mettre à jour
1. API : `node apps/api/scripts/build-edge.mjs`, commit, push, puis redéployer la fonction `kolo` avec l'import du nouveau commit.
2. Interface : `node apps/web/scripts/build-static.mjs`, puis copier `apps/web/out/` dans la branche `gh-pages` et pousser.

## Limites connues
- Supabase sert le HTML de ses fonctions en texte brut : l'API redirige donc vers l'interface pour les landing pages (`/p/<slug>/`, affichées dans un cadre isolé), la confirmation des formulaires (`/merci/`) et la désinscription (`/desinscription/`).
- Interface et API sur deux domaines : cookie de session `SameSite=None; Partitioned`. Vérifié sur Chromium.
- Offre gratuite Supabase : 500 Mo de base ; un projet inactif peut être mis en pause (les tâches planifiées l'appellent chaque minute).
- Sauvegardes : celles de Supabase (quotidiennes) ; pas de restauration à la minute en offre gratuite.
