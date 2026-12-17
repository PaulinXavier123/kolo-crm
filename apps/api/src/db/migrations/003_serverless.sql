-- Hébergement sans serveur (Vercel) : file de tâches, petites valeurs temporaires et fichiers stockés dans PostgreSQL,
-- pour ne dépendre ni d'un Redis ni d'un disque persistant. Inutilisées en mode serveur (BullMQ, disque).

create table if not exists jobs (
  id bigserial primary key,
  queue text not null,
  name text not null,
  data jsonb not null default '{}',
  job_key text unique,                         -- dédoublonnage (équivalent du jobId BullMQ)
  status text not null default 'waiting' check (status in ('waiting', 'active', 'completed', 'failed')),
  run_at timestamptz not null default now(),
  attempts int not null default 0,
  max_attempts int not null default 5,
  backoff_ms int not null default 5000,
  last_error text,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists jobs_due on jobs (run_at) where status = 'waiting';
create index if not exists jobs_queue_status on jobs (queue, status);

create table if not exists kv_store (
  key text primary key,
  value text not null,
  expires_at timestamptz not null
);
create index if not exists kv_store_expires on kv_store (expires_at);

create table if not exists file_blobs (
  storage_key text primary key,
  data bytea not null,
  created_at timestamptz not null default now()
);
