# Sauvegarde, restauration et plan de reprise

## Sur Vercel (base Neon)

Pas de `pg_dump` sur Vercel : la base est chez Neon, qui garde l'historique des modifications et restaure la base à une
minute précise (RPO de l'ordre de la minute ; durée de l'historique selon l'offre Neon, à vérifier).
Restaurer : console Neon → projet → **Restore** (ou créer une branche à un instant passé pour vérifier avant).
Copie hors de Neon, chaque semaine depuis un ordinateur avec PostgreSQL 16 :
`pg_dump --format=custom --no-owner "$DATABASE_URL_UNPOOLED" > kolo-$(date +%F).dump`, puis rangez le fichier chiffré hors site.
Les fichiers (pièces jointes, exports) sont dans la base : ils sont inclus.

## Ce qui est sauvegardé (mode serveur)
- **Base PostgreSQL** : `pg_dump` complet, chiffré AES-256-GCM (clé dérivée de `ENCRYPTION_KEY`), empreinte SHA-256 enregistrée. Planifiée par le worker toutes les 15 min par défaut (`BACKUP_CRON`) et déclenchable dans *Administration → Sauvegardes → Sauvegarder maintenant*. Historique et statut (ok / échec) dans le même onglet.
- **Fichiers** : volume `files`, à synchroniser avec le même script hors site.

## Copie hors site (RPO 15 min)
```bash
*/15 * * * *  BACKUP_S3_URI=s3://votre-bucket/kolo-crm /opt/kolo-crm/infra/backup-offsite.sh
```
Les fichiers quittent le serveur déjà chiffrés. Conservation locale : 30 jours (`BACKUP_KEEP_DAYS`).

## Vérifier une sauvegarde (à faire chaque mois)
```bash
npm run restore -- backups/kolo-AAAA-MM-JJ….dump.enc --verify
```
Contrôle : déchiffrement (toute altération est détectée) et validité de l'archive.

## Restaurer
1. Créer une base vide (jamais directement sur la production sans l'avoir arrêtée).
2. Restaurer :
```bash
npm run restore -- backups/kolo-AAAA-MM-JJ….dump.enc --target postgres://kolo:MOTDEPASSE@hote:5432/kolo_crm_restaure
```
La restauration se fait en une seule transaction : en cas d'erreur, la base cible reste inchangée.
3. Pointer `DATABASE_URL` vers la base restaurée, redémarrer `api` et `worker`, vérifier *Administration → Audit → Vérifier l'intégrité*.

Testé le 17/12/2026 : sauvegarde de 266 Ko restaurée sur une base neuve, mêmes nombres de contacts (91) et d'opportunités (29) ; fichier volontairement altéré refusé.

## Plan de reprise (RTO 4 h)
| Étape | Durée indicative |
|---|---|
| Constater l'incident, décider la bascule (direction + admin système) | 30 min |
| Démarrer le serveur de secours (`docker compose up -d`) avec le même `.env` | 30 min |
| Récupérer la dernière sauvegarde hors site et restaurer | 30–60 min |
| Basculer le DNS, vérifier connexion, audit, envois | 30 min |
| Informer l'équipe, rejouer les webhooks en échec | 30 min |

Sans `ENCRYPTION_KEY`, aucune sauvegarde n'est lisible : la conserver dans un coffre-fort détenu par Kolo Brand Studio, pas uniquement par un prestataire.
