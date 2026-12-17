-- KOLO CRM — schéma initial. Toutes les tables métier portent workspace_id (isolation par espace de travail).
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists citext;

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null, legal_name text, timezone text not null default 'Africa/Abidjan',
  currency text not null default 'XOF', locale text not null default 'fr-CI',
  settings jsonb not null default '{}', ai_enabled boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table roles (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  key text not null, name text not null, permissions text[] not null default '{}', is_system boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (workspace_id, key));

create table teams (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table users (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  email citext not null unique, name text not null, password_hash text, role_id uuid not null references roles(id),
  team_id uuid references teams(id) on delete set null, status text not null default 'active' check (status in ('active','invited','disabled')),
  mfa_secret text, mfa_enabled boolean not null default false, failed_logins int not null default 0, locked_until timestamptz,
  last_login_at timestamptz, deleted_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table sessions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique, csrf_token text not null, ip text, user_agent text, mfa_passed boolean not null default false,
  expires_at timestamptz not null, revoked_at timestamptz, created_at timestamptz not null default now(), last_seen_at timestamptz not null default now());
create index sessions_user_idx on sessions(user_id);

create table login_codes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  purpose text not null check (purpose in ('login','reset','invite')), code_hash text not null, expires_at timestamptz not null, used_at timestamptz,
  attempts int not null default 0, created_at timestamptz not null default now());

create table companies (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, legal_name text, industry text, size text, address text, city text, country text, website text, phone text, email text,
  owner_id uuid references users(id) on delete set null, source text, status text not null default 'prospect',
  attributes jsonb not null default '{}', archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index companies_ws_idx on companies(workspace_id, archived_at, created_at desc);
create index companies_name_trgm on companies using gin (name gin_trgm_ops);

create table contacts (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  first_name text, last_name text, email citext, phone text, company_id uuid references companies(id) on delete set null,
  job_title text, address text, city text, country text, website text, source text, status text not null default 'lead',
  owner_id uuid references users(id) on delete set null, tags text[] not null default '{}', attributes jsonb not null default '{}',
  score int not null default 0, birthday date, last_interaction_at timestamptz,
  email_consent boolean not null default false, sms_consent boolean not null default false, whatsapp_consent boolean not null default false,
  archived_at timestamptz, merged_into uuid,
  search tsvector generated always as (to_tsvector('simple', coalesce(first_name,'')||' '||coalesce(last_name,'')||' '||coalesce(email::text,'')||' '||coalesce(phone,'')||' '||coalesce(job_title,''))) stored,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index contacts_ws_list_idx on contacts(workspace_id, archived_at, created_at desc);
create index contacts_ws_email_idx on contacts(workspace_id, email);
create index contacts_ws_status_idx on contacts(workspace_id, status);
create index contacts_ws_owner_idx on contacts(workspace_id, owner_id);
create index contacts_company_idx on contacts(company_id);
create index contacts_score_idx on contacts(workspace_id, score desc);
create index contacts_search_idx on contacts using gin(search);
create index contacts_tags_idx on contacts using gin(tags);
create index contacts_name_trgm on contacts using gin ((coalesce(first_name,'')||' '||coalesce(last_name,'')) gin_trgm_ops);

create table custom_fields (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  entity text not null, key text not null, label text not null, type text not null default 'text', options jsonb not null default '[]', required boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, entity, key));
create table contact_attributes (  -- historique de provenance des attributs (Data platform)
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  contact_id uuid not null references contacts(id) on delete cascade, key text not null, value jsonb, source text not null default 'manual',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index contact_attributes_idx on contact_attributes(contact_id, key);

create table tags (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, color text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, name));

create table lists (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, description text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table list_memberships (
  list_id uuid not null references lists(id) on delete cascade, contact_id uuid not null references contacts(id) on delete cascade,
  status text not null default 'subscribed' check (status in ('subscribed','unsubscribed')), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (list_id, contact_id));
create index list_memberships_contact_idx on list_memberships(contact_id);

create table segments (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, definition jsonb not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table scoring_rules (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  event_type text not null, points int not null, description text, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table score_events ( -- explicabilité du score
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  contact_id uuid not null references contacts(id) on delete cascade, rule_id uuid references scoring_rules(id) on delete set null,
  event_type text not null, points int not null, created_at timestamptz not null default now());
create index score_events_contact_idx on score_events(contact_id, created_at desc);

create table pipelines (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, is_default boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table pipeline_stages (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  pipeline_id uuid not null references pipelines(id) on delete cascade, name text not null, position int not null,
  probability int not null default 10, kind text not null default 'open' check (kind in ('open','won','lost')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index pipeline_stages_idx on pipeline_stages(pipeline_id, position);

create table deals (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, pipeline_id uuid not null references pipelines(id), stage_id uuid not null references pipeline_stages(id),
  company_id uuid references companies(id) on delete set null, value numeric(14,2) not null default 0, currency text not null default 'XOF',
  probability int, owner_id uuid references users(id) on delete set null, expected_close_date date, lost_reason text,
  status text not null default 'open' check (status in ('open','won','lost')), closed_at timestamptz, source text, service text,
  position double precision not null default 0, archived_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index deals_ws_idx on deals(workspace_id, pipeline_id, stage_id, position);
create index deals_ws_status_idx on deals(workspace_id, status, closed_at);
create index deals_owner_idx on deals(workspace_id, owner_id);
create index deals_company_idx on deals(company_id);
create table deal_contacts (
  deal_id uuid not null references deals(id) on delete cascade, contact_id uuid not null references contacts(id) on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), primary key (deal_id, contact_id));
create index deal_contacts_contact_idx on deal_contacts(contact_id);

create table tasks (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null, type text not null default 'follow_up', description text, due_at timestamptz, reminder_at timestamptz,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'todo' check (status in ('todo','in_progress','done','cancelled')),
  assignee_id uuid references users(id) on delete set null, contact_id uuid references contacts(id) on delete cascade,
  company_id uuid references companies(id) on delete cascade, deal_id uuid references deals(id) on delete cascade, completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index tasks_ws_idx on tasks(workspace_id, status, due_at);
create index tasks_assignee_idx on tasks(assignee_id, status, due_at);
create index tasks_contact_idx on tasks(contact_id);
create index tasks_deal_idx on tasks(deal_id);

create table activities (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  type text not null, subject text not null, body text, contact_id uuid references contacts(id) on delete cascade,
  company_id uuid references companies(id) on delete cascade, deal_id uuid references deals(id) on delete cascade,
  user_id uuid references users(id) on delete set null, metadata jsonb not null default '{}', occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index activities_contact_idx on activities(contact_id, occurred_at desc);
create index activities_company_idx on activities(company_id, occurred_at desc);
create index activities_deal_idx on activities(deal_id, occurred_at desc);
create index activities_ws_idx on activities(workspace_id, occurred_at desc);

create table notes (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  body text not null, contact_id uuid references contacts(id) on delete cascade, company_id uuid references companies(id) on delete cascade,
  deal_id uuid references deals(id) on delete cascade, ticket_id uuid, author_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index notes_contact_idx on notes(contact_id); create index notes_company_idx on notes(company_id); create index notes_deal_idx on notes(deal_id);

create table booking_pages (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  slug text not null unique, title text not null, owner_id uuid not null references users(id) on delete cascade, duration_min int not null default 30,
  availability jsonb not null default '{"days":[1,2,3,4,5],"start":"09:00","end":"17:00"}', active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table meetings (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null, starts_at timestamptz not null, ends_at timestamptz not null, location text, description text,
  status text not null default 'confirmed' check (status in ('confirmed','cancelled','done','tentative')),
  owner_id uuid references users(id) on delete set null, contact_id uuid references contacts(id) on delete set null,
  deal_id uuid references deals(id) on delete set null, booking_page_id uuid references booking_pages(id) on delete set null,
  external_id text, reminder_sent_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index meetings_ws_idx on meetings(workspace_id, starts_at);
create index meetings_owner_idx on meetings(owner_id, starts_at);
create index meetings_contact_idx on meetings(contact_id);

create table calls (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  direction text not null check (direction in ('inbound','outbound')), from_number text, to_number text, duration_sec int not null default 0,
  status text not null default 'completed', contact_id uuid references contacts(id) on delete set null, user_id uuid references users(id) on delete set null,
  recording_consent boolean not null default false, recording_url text, notes text, summary text, provider_call_id text,
  occurred_at timestamptz not null default now(), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index calls_ws_idx on calls(workspace_id, occurred_at desc); create index calls_contact_idx on calls(contact_id);

create table files (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, mime text not null, size bigint not null, storage_key text not null, sha256 text not null,
  uploaded_by uuid references users(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table documents (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null, category text, file_id uuid references files(id) on delete set null, contact_id uuid references contacts(id) on delete set null,
  company_id uuid references companies(id) on delete set null, deal_id uuid references deals(id) on delete set null,
  signature_status text not null default 'none', signature_provider text, signature_ref text, signed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index documents_ws_idx on documents(workspace_id, created_at desc);

create table quotes (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  number text not null, title text, contact_id uuid references contacts(id) on delete set null, company_id uuid references companies(id) on delete set null,
  deal_id uuid references deals(id) on delete set null, status text not null default 'draft' check (status in ('draft','sent','accepted','refused','expired')),
  currency text not null default 'XOF', valid_until date, terms text, items jsonb not null default '[]', global_discount numeric(14,2) not null default 0,
  subtotal numeric(14,2) not null default 0, discount_total numeric(14,2) not null default 0, tax_total numeric(14,2) not null default 0, total numeric(14,2) not null default 0,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (workspace_id, number));
create index quotes_ws_idx on quotes(workspace_id, created_at desc);

create table email_templates (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, channel text not null default 'email', category text, subject text, blocks jsonb not null default '[]', body text,
  transactional boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table campaigns (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, channel text not null check (channel in ('email','sms','whatsapp','push')),
  status text not null default 'draft' check (status in ('draft','scheduled','sending','sent','cancelled','failed')),
  subject text, subject_b text, ab_split int not null default 0, sender_name text, sender_email text, template_id uuid references email_templates(id) on delete set null,
  blocks jsonb not null default '[]', body text, whatsapp_template text, audience jsonb not null default '{"list_ids":[],"segment_ids":[]}',
  scheduled_at timestamptz, sent_at timestamptz, stats jsonb not null default '{}', created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index campaigns_ws_idx on campaigns(workspace_id, status, created_at desc);

create table messages (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete cascade, contact_id uuid references contacts(id) on delete set null,
  channel text not null, to_address text not null, subject text, variant text, provider text, provider_message_id text,
  status text not null default 'queued', error text, transactional boolean not null default false, template_key text,
  sent_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (campaign_id, contact_id));
create index messages_ws_idx on messages(workspace_id, created_at desc);
create index messages_provider_idx on messages(provider_message_id);
create index messages_contact_idx on messages(contact_id, created_at desc);

create table message_events (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  message_id uuid not null references messages(id) on delete cascade, type text not null, metadata jsonb not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index message_events_msg_idx on message_events(message_id, type);

create table suppression_lists (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  channel text not null, value citext not null, reason text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, channel, value));

create table consent_records (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  contact_id uuid not null references contacts(id) on delete cascade, channel text not null, granted boolean not null,
  source text not null, proof text, ip text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index consent_contact_idx on consent_records(contact_id, created_at desc);

create table workflows (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, status text not null default 'draft' check (status in ('draft','active','paused')),
  trigger jsonb not null default '{"type":"contact.created"}', allow_reentry boolean not null default false, version int not null default 1,
  stats jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table workflow_steps (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  workflow_id uuid not null references workflows(id) on delete cascade, key text not null, type text not null, config jsonb not null default '{}',
  next_key text, else_key text, position int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workflow_id, key));
create table workflow_executions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  workflow_id uuid not null references workflows(id) on delete cascade, contact_id uuid references contacts(id) on delete cascade,
  status text not null default 'running' check (status in ('running','waiting','completed','failed','cancelled','paused')),
  current_step text, context jsonb not null default '{}', dedupe_key text, steps_run int not null default 0, error text, next_run_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (workflow_id, dedupe_key));
create index workflow_exec_idx on workflow_executions(workflow_id, status);
create table workflow_logs (
  id uuid primary key default gen_random_uuid(), execution_id uuid not null references workflow_executions(id) on delete cascade,
  step_key text, status text not null, message text, created_at timestamptz not null default now());
create index workflow_logs_exec_idx on workflow_logs(execution_id, created_at);

create table forms (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, slug text not null unique, fields jsonb not null default '[]', list_id uuid references lists(id) on delete set null,
  consent_text text, success_message text not null default 'Merci, votre demande a bien été reçue.', redirect_url text,
  status text not null default 'active', views int not null default 0, submissions_count int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table form_submissions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  form_id uuid not null references forms(id) on delete cascade, contact_id uuid references contacts(id) on delete set null,
  data jsonb not null, ip text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index form_submissions_idx on form_submissions(form_id, created_at desc);

create table landing_pages (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null, slug text not null unique, blocks jsonb not null default '[]', seo jsonb not null default '{}', custom_domain text,
  status text not null default 'draft' check (status in ('draft','published')), published_at timestamptz,
  views int not null default 0, conversions int not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table popups (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, trigger jsonb not null default '{"type":"delay","seconds":5}', content jsonb not null default '{}', form_id uuid references forms(id) on delete set null,
  status text not null default 'draft', views int not null default 0, conversions int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  contact_id uuid references contacts(id) on delete cascade, platform text not null default 'web', endpoint text not null, keys jsonb not null default '{}',
  consent boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, endpoint));

create table conversations (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  channel text not null, contact_id uuid references contacts(id) on delete set null, subject text,
  status text not null default 'open' check (status in ('open','pending','closed')), priority text not null default 'normal',
  assignee_id uuid references users(id) on delete set null, labels text[] not null default '{}', external_thread_id text,
  last_message_at timestamptz not null default now(), unread boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index conversations_ws_idx on conversations(workspace_id, status, last_message_at desc);
create index conversations_assignee_idx on conversations(assignee_id, status);
create table conversation_messages (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade, direction text not null check (direction in ('in','out','note')),
  body text not null, author_id uuid references users(id) on delete set null, external_id text, status text not null default 'sent',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index conv_messages_idx on conversation_messages(conversation_id, created_at);
create table reply_templates (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, body text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table tickets (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  number int not null, subject text not null, description text, category text, priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','pending','resolved','closed')), contact_id uuid references contacts(id) on delete set null,
  assignee_id uuid references users(id) on delete set null, due_at timestamptz, first_response_at timestamptz, resolved_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, number));
create index tickets_ws_idx on tickets(workspace_id, status, due_at);
create table ticket_replies (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  ticket_id uuid not null references tickets(id) on delete cascade, body text not null, internal boolean not null default false,
  author_id uuid references users(id) on delete set null, file_id uuid references files(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index ticket_replies_idx on ticket_replies(ticket_id, created_at);
create table sla_policies (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  priority text not null, first_response_hours int not null, resolution_hours int not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, priority));
create table routing_rules (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, match_category text, match_priority text, assignee_id uuid references users(id) on delete cascade, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table kb_articles (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null, slug text not null, category text, body text not null default '', status text not null default 'draft',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, slug));

create table products (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, sku text, category text, description text, price numeric(14,2) not null default 0, currency text not null default 'XOF',
  stock int, image_url text, variants jsonb not null default '[]', active boolean not null default true, external_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index products_ws_idx on products(workspace_id, active, name);
create table orders (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  number text not null, contact_id uuid references contacts(id) on delete set null, status text not null default 'pending'
  check (status in ('cart','pending','paid','shipped','completed','cancelled','refunded','abandoned')),
  currency text not null default 'XOF', total numeric(14,2) not null default 0, source text not null default 'manual', external_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, number));
create index orders_ws_idx on orders(workspace_id, status, created_at desc); create index orders_contact_idx on orders(contact_id);
create table order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null, name text not null, quantity int not null default 1, unit_price numeric(14,2) not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index order_items_order_idx on order_items(order_id);

create table payments (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null, provider_ref text, order_id uuid references orders(id) on delete set null, quote_id uuid references quotes(id) on delete set null,
  contact_id uuid references contacts(id) on delete set null, amount numeric(14,2) not null, currency text not null default 'XOF',
  status text not null default 'pending' check (status in ('pending','succeeded','failed','refunded','cancelled')),
  payment_url text, reconciled boolean not null default false, metadata jsonb not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index payments_ws_idx on payments(workspace_id, status, created_at desc);
create unique index payments_provider_ref_idx on payments(provider, provider_ref) where provider_ref is not null;

create table loyalty_programs (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, points_per_unit numeric(10,4) not null default 0.001, tiers jsonb not null default '[]', rewards jsonb not null default '[]',
  expiry_days int, terms text, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table loyalty_transactions (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  program_id uuid not null references loyalty_programs(id) on delete cascade, contact_id uuid not null references contacts(id) on delete cascade,
  points int not null, reason text not null, order_id uuid references orders(id) on delete set null, expires_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index loyalty_tx_idx on loyalty_transactions(program_id, contact_id);
create table coupons (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  code text not null, program_id uuid references loyalty_programs(id) on delete set null, contact_id uuid references contacts(id) on delete set null,
  kind text not null default 'percent', value numeric(10,2) not null, wallet_pass boolean not null default false,
  expires_at timestamptz, used_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, code));

create table custom_objects (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  key text not null, name text not null, schema jsonb not null default '[]', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id,key));
create table custom_records (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  object_id uuid not null references custom_objects(id) on delete cascade, contact_id uuid references contacts(id) on delete set null,
  data jsonb not null default '{}', source text not null default 'manual', created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index custom_records_idx on custom_records(object_id, created_at desc);

create table integrations (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null, category text not null, status text not null default 'disconnected', config_encrypted text,
  last_check_at timestamptz, last_error text, monthly_cost_estimate text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, provider));

create table api_keys (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, prefix text not null, key_hash text not null unique, scopes text[] not null default '{}', created_by uuid references users(id) on delete set null,
  last_used_at timestamptz, revoked_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table webhooks (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  url text not null, events text[] not null, secret_encrypted text not null, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table webhook_deliveries (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  webhook_id uuid not null references webhooks(id) on delete cascade, event_id uuid not null, event text not null, payload jsonb not null,
  status text not null default 'pending', response_code int, attempts int not null default 0, last_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(webhook_id, event_id));
create index webhook_deliveries_idx on webhook_deliveries(webhook_id, created_at desc);

create table inbound_webhook_events ( -- anti-doublon sur les webhooks reçus des fournisseurs
  provider text not null, event_id text not null, received_at timestamptz not null default now(), primary key(provider, event_id));

create table events (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  type text not null, contact_id uuid references contacts(id) on delete set null, payload jsonb not null default '{}', source text not null default 'app',
  idempotency_key text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id, idempotency_key));
create index events_ws_idx on events(workspace_id, type, created_at desc); create index events_contact_idx on events(contact_id, created_at desc);

create table reports (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, definition jsonb not null, created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table dashboards (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade, name text not null, layout jsonb not null default '[]', is_default boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table audit_logs (
  id bigserial primary key, workspace_id uuid not null references workspaces(id) on delete cascade, actor_id uuid, actor_type text not null default 'user',
  action text not null, entity text, entity_id text, ip text, metadata jsonb not null default '{}', prev_hash text, hash text not null,
  created_at timestamptz not null default now());
create index audit_ws_idx on audit_logs(workspace_id, id desc);
-- Les journaux d'audit sont en ajout seul : toute modification/suppression est refusée au niveau base.
create or replace function audit_immutable() returns trigger language plpgsql as $$
begin raise exception 'audit_logs est en ajout seul'; end $$;
create trigger audit_no_update before update or delete on audit_logs for each row execute function audit_immutable();

create table notifications (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade, title text not null, body text, link text, read_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index notifications_user_idx on notifications(user_id, read_at, created_at desc);

create table export_jobs (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid references users(id) on delete set null, type text not null, format text not null, params jsonb not null default '{}',
  status text not null default 'queued', file_id uuid references files(id) on delete set null, error text, rows int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table ai_logs (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid references users(id) on delete set null, feature text not null, model text, input_chars int, output_chars int, redactions int not null default 0,
  status text not null, created_at timestamptz not null default now());

create table backups (
  id uuid primary key default gen_random_uuid(), file_name text not null, size bigint, sha256 text, status text not null,
  verified_at timestamptz, created_at timestamptz not null default now());

create table sync_log ( -- architecture hybride : journal de réplication cloud -> privé
  id bigserial primary key, direction text not null, entity text not null, entity_id text, status text not null, detail text, created_at timestamptz not null default now());

create table idempotency_keys (
  key text not null, workspace_id uuid not null, method text not null, path text not null, status_code int not null, response jsonb,
  created_at timestamptz not null default now(), primary key (workspace_id, key));

do $$ declare t text; begin
  for t in select table_name from information_schema.columns where column_name='updated_at' and table_schema='public' loop
    execute format('create trigger %I_touch before update on %I for each row execute function touch_updated_at()', t, t);
  end loop; end $$;
