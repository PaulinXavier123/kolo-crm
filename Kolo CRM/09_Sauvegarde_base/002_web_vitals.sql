-- Règle 30 : mesures de vitesse réelle (Core Web Vitals) envoyées par les navigateurs des utilisateurs.
-- Aucune donnée personnelle : chemin normalisé (identifiants remplacés), métrique, valeur, type de réseau et d'appareil.
create table web_vitals (
  id bigserial primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  page text not null,
  metric text not null check (metric in ('LCP', 'FCP', 'CLS', 'INP', 'TTFB')),
  value double precision not null,
  rating text not null check (rating in ('good', 'needs-improvement', 'poor')),
  connection text,
  device text check (device in ('mobile', 'desktop')),
  created_at timestamptz not null default now()
);
create index web_vitals_ws_time_idx on web_vitals (workspace_id, created_at desc);
create index web_vitals_metric_idx on web_vitals (workspace_id, metric, page, created_at desc);
