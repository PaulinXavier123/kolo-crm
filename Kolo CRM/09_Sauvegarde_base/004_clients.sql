-- Espace clients : un tableau de bord par client engagé (créé automatiquement à la signature).
-- Accompagnement, livrables, plateformes, publicité, indicateurs, leads du client, rapports et journal.
-- Jamais de mot de passe de plateforme : les accès passent par des rôles (Business Manager, administrateur de page…).

create table if not exists client_accounts (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  contact_id uuid references contacts(id) on delete set null,
  company_id uuid references companies(id) on delete set null,
  owner_id uuid references users(id) on delete set null,
  status text not null default 'onboarding' check (status in ('onboarding','active','paused','ended')),
  phase text not null default 'diagnostic' check (phase in ('diagnostic','strategie','production','mesure','fidelisation')),
  health text not null default 'good' check (health in ('good','watch','risk')),
  offers text[] not null default '{}',
  started_at date not null default current_date,
  engagement_end date,
  monthly_fee numeric(14,2) not null default 0,
  objectives text,
  strategy text,
  targets text,
  notes text,
  sector text,
  last_report_at date,
  archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index if not exists client_accounts_contact_uq on client_accounts(workspace_id, contact_id) where contact_id is not null;
create index if not exists client_accounts_list on client_accounts(workspace_id, status, updated_at desc) where archived_at is null;
create index if not exists client_accounts_company on client_accounts(workspace_id, company_id);
create index if not exists client_accounts_name_trgm on client_accounts using gin (name gin_trgm_ops);

create table if not exists client_platforms (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id uuid not null references client_accounts(id) on delete cascade,
  kind text not null check (kind in ('facebook','instagram','tiktok','linkedin','youtube','x','site','google_business','whatsapp','meta_ads','google_ads','tiktok_ads','autre')),
  label text, url text,
  access text not null default 'a_demander' check (access in ('a_demander','demande','accorde','retire','sans_objet')),
  access_method text,
  followers int, last_check date, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists client_platforms_acc on client_platforms(account_id);

create table if not exists client_deliverables (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id uuid not null references client_accounts(id) on delete cascade,
  title text not null,
  phase text not null default 'production' check (phase in ('diagnostic','strategie','production','mesure','fidelisation')),
  kind text not null default 'autre' check (kind in ('reunion','acces','strategie','publication','visuel','video','campagne','site','document','rapport','autre')),
  status text not null default 'a_faire' check (status in ('a_faire','en_cours','a_valider','valide','publie','annule')),
  due_date date, done_at timestamptz, assignee_id uuid references users(id) on delete set null,
  link text, notes text, position int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists client_deliverables_acc on client_deliverables(account_id, status, due_date);
create index if not exists client_deliverables_due on client_deliverables(workspace_id, due_date) where status not in ('valide','publie','annule');

create table if not exists client_ad_campaigns (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id uuid not null references client_accounts(id) on delete cascade,
  name text not null,
  platform text not null default 'meta' check (platform in ('meta','google','tiktok','linkedin','autre')),
  objective text,
  status text not null default 'preparation' check (status in ('preparation','active','paused','ended')),
  start_date date, end_date date,
  budget numeric(14,2) not null default 0, spend numeric(14,2) not null default 0,
  impressions bigint not null default 0, clicks bigint not null default 0, leads int not null default 0, messages int not null default 0,
  notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists client_ads_acc on client_ad_campaigns(account_id, status);

create table if not exists client_kpis (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id uuid not null references client_accounts(id) on delete cascade,
  period date not null,
  metric text not null,
  value numeric(16,2) not null default 0, target numeric(16,2), source text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (account_id, period, metric));

create table if not exists client_leads (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id uuid not null references client_accounts(id) on delete cascade,
  name text not null, phone text, email text,
  source text not null default 'autre' check (source in ('facebook','instagram','whatsapp','site','google','tiktok','linkedin','telephone','recommandation','salon','autre')),
  ad_campaign_id uuid references client_ad_campaigns(id) on delete set null,
  status text not null default 'nouveau' check (status in ('nouveau','contacte','qualifie','converti','perdu')),
  value numeric(14,2), received_at timestamptz not null default now(), notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists client_leads_acc on client_leads(account_id, received_at desc);

create table if not exists client_reports (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id uuid not null references client_accounts(id) on delete cascade,
  title text not null, period_start date not null, period_end date not null,
  status text not null default 'brouillon' check (status in ('brouillon','valide','envoye')),
  summary text, highlights text, recommendations text, next_steps text,
  snapshot jsonb not null default '{}',
  sent_at timestamptz, sent_to text, created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (account_id, period_start, period_end));
create index if not exists client_reports_acc on client_reports(account_id, period_end desc);

-- Journal du client : chaque action (création, livrable validé, rapport envoyé…) est tracée avec son auteur.
create table if not exists client_events (
  id bigserial primary key, workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id uuid not null references client_accounts(id) on delete cascade,
  kind text not null, message text not null, actor_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now());
create index if not exists client_events_acc on client_events(account_id, created_at desc);

do $$ declare t text; begin
  foreach t in array array['client_accounts','client_platforms','client_deliverables','client_ad_campaigns','client_kpis','client_leads','client_reports'] loop
    execute format('drop trigger if exists %I_touch on %I', t, t);
    execute format('create trigger %I_touch before update on %I for each row execute function touch_updated_at()', t, t);
  end loop;
end $$;
