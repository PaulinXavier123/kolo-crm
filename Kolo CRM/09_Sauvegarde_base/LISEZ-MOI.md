# Sauvegarde de la structure

Ce dossier contient la **structure** de la base et le **kit d'automatisation**, sans aucune donnée de contact (pas de données personnelles en dehors du CRM).

- `001_schema.sql`, `002_web_vitals.sql`, `003_serverless.sql` : création des tables, dans l'ordre.
- `kit-automatisations.sql` : listes, formulaires, landing pages, 62 modèles d'e-mails, 18 scénarios, campagnes. Il peut être relancé sans créer de doublons.

Les données (contacts, ventes, messages) sont sauvegardées automatiquement par Supabase. La procédure de restauration est décrite dans `08_Guides_mode_emploi/SAUVEGARDE.md`.
