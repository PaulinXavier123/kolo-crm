-- Import automatique Meta Ads dans l'Espace clients.
-- Chaque client relie son compte publicitaire (accès partenaire donné au Business Manager de Kolo, jamais de mot de passe).
alter table client_platforms add column if not exists external_id text;
alter table client_platforms add column if not exists last_sync_at timestamptz;
alter table client_platforms add column if not exists sync_error text;
create index if not exists client_platforms_meta on client_platforms(last_sync_at nulls first) where kind = 'meta_ads' and external_id is not null;

alter table client_ad_campaigns add column if not exists external_id text;
alter table client_ad_campaigns add column if not exists currency text;
alter table client_ad_campaigns add column if not exists reach bigint not null default 0;
alter table client_ad_campaigns add column if not exists synced_at timestamptz;
create unique index if not exists client_ads_ext on client_ad_campaigns(account_id, platform, external_id) where external_id is not null;
