-- Publication des contenus du calendrier éditorial sur les comptes de l'entreprise (Facebook, Instagram, LinkedIn, TikTok).
-- Rien ne part sans validation : une publication non validée n'a aucun envoi programmé (social_targets vide).
create table if not exists social_accounts (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  network text not null check (network in ('facebook','instagram','linkedin','tiktok')),
  route text not null check (route in ('buffer','facebook_page')),
  external_id text not null, org_id text, name text not null, handle text, url text, avatar text,
  confirmed_by uuid references users(id) on delete set null, confirmed_at timestamptz not null default now(),
  primary key (workspace_id, network));

create table if not exists social_posts (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  source text not null, source_ref text not null,
  scheduled_at timestamptz not null, title text not null, caption text not null,
  page text, audit boolean not null default false, networks text[] not null default '{}',
  images jsonb not null default '[]', images_expected int not null default 1,
  validated_by uuid references users(id) on delete set null, validated_at timestamptz,
  manual_done boolean not null default false, media_cache jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, source, source_ref));

-- Un envoi par publication et par réseau : la contrainte d'unicité et le passage scheduled → sending empêchent les doublons.
create table if not exists social_targets (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  post_id uuid not null references social_posts(id) on delete cascade, network text not null,
  status text not null default 'scheduled' check (status in ('scheduled','sending','processing','published','failed','missed','uncertain')),
  body text not null, account jsonb not null,
  run_at timestamptz not null, attempts int not null default 0, started_at timestamptz, next_check_at timestamptz,
  external_id text, external_url text, error text, published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (post_id, network));
create index if not exists social_targets_due on social_targets(status, run_at) where status in ('scheduled','sending','processing');

-- Verrou Supabase : aucune table n'est lisible ni modifiable par l'API de données publique (le CRM se connecte en propriétaire).
alter table social_accounts enable row level security;
alter table social_posts enable row level security;
alter table social_targets enable row level security;
alter table client_accounts enable row level security;
alter table client_platforms enable row level security;
alter table client_deliverables enable row level security;
alter table client_ad_campaigns enable row level security;
alter table client_kpis enable row level security;
alter table client_leads enable row level security;
alter table client_reports enable row level security;
alter table client_events enable row level security;
