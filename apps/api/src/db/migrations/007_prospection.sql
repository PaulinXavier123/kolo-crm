-- Agent de prospection de Kolo Brand Studio.
-- Cible : entreprises (B2B), 80 % Côte d'Ivoire, 20 % reste de l'Afrique francophone. Jamais de fiches sur des particuliers.
-- Base légale : intérêt légitime B2B. Provenance de chaque donnée conservée (source, lien, date). Opposition respectée à vie.
-- Rien ne part sans validation humaine : un message « brouillon » ne s'envoie jamais tout seul.
create table if not exists prospect_searches (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  source text not null check (source in ('google_maps','apify_maps','apify_google','website','import','manual')),
  query text not null, sector text, city text, country text not null default 'Côte d''Ivoire',
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  external_run text, found int not null default 0, added int not null default 0, error text,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists prospect_searches_ws_idx on prospect_searches(workspace_id, created_at desc);

create table if not exists prospects (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  search_id uuid references prospect_searches(id) on delete set null,
  name text not null, sector text, city text, country text not null default 'Côte d''Ivoire', zone text not null default 'ci' check (zone in ('ci','afrique')),
  address text, phone text, email citext, contact_name text, contact_role text, website text,
  linkedin_url text, facebook_url text, instagram_url text, tiktok_url text,
  rating numeric(3,1), reviews int, description text,
  source text not null, source_url text, source_ref text, collected_at timestamptz not null default now(),
  legal_basis text not null default 'Intérêt légitime B2B',
  analysis jsonb not null default '{}', score int not null default 0, offer text, angle text,
  status text not null default 'new' check (status in ('new','qualified','contacted','replied','meeting','won','lost','opted_out','excluded')),
  sequence_step int not null default 0, next_action_at timestamptz, last_contacted_at timestamptz, replied_at timestamptz,
  contact_id uuid references contacts(id) on delete set null, company_id uuid references companies(id) on delete set null, deal_id uuid references deals(id) on delete set null,
  owner_id uuid references users(id) on delete set null, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index if not exists prospects_ref_uniq on prospects(workspace_id, source_ref) where source_ref is not null;
create index if not exists prospects_ws_status_idx on prospects(workspace_id, status, score desc);
create index if not exists prospects_ws_created_idx on prospects(workspace_id, created_at desc);
create index if not exists prospects_ws_email_idx on prospects(workspace_id, email);
create index if not exists prospects_next_idx on prospects(next_action_at) where next_action_at is not null;
create index if not exists prospects_name_trgm on prospects using gin (name gin_trgm_ops);

create table if not exists prospect_messages (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  prospect_id uuid not null references prospects(id) on delete cascade,
  channel text not null check (channel in ('email','linkedin','whatsapp','facebook','instagram','telephone')),
  direction text not null default 'out' check (direction in ('out','in')),
  step text not null default 'premier_contact', subject text, body text not null,
  status text not null default 'draft' check (status in ('draft','sending','sent','failed','received','done','cancelled')),
  author text not null default 'agent', ai boolean not null default false, intent text,
  message_id uuid references messages(id) on delete set null, error text,
  approved_by uuid references users(id) on delete set null, approved_at timestamptz, sent_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists prospect_messages_p_idx on prospect_messages(prospect_id, created_at);
create index if not exists prospect_messages_ws_idx on prospect_messages(workspace_id, status, created_at desc);
