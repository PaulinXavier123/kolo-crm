-- Calendrier éditorial : publications ajoutées à la main dans le CRM (onglet « Ajouter et gérer moi-même »).
-- Rubrique et thématique servent au classement et aux filtres ; elles ne changent rien à l'envoi.
alter table social_posts add column if not exists rubrique text;
alter table social_posts add column if not exists theme text;
create index if not exists social_posts_ws_source_date on social_posts(workspace_id, source, scheduled_at);
