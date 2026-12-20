create table morphly_workspace.preview_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  expires_at timestamptz not null
);
create index morphly_preview_sessions_owner on morphly_workspace.preview_sessions(owner_id);
create index morphly_preview_sessions_expiry on morphly_workspace.preview_sessions(expires_at);

create table morphly_workspace.preview_auth_limits (
  bucket text primary key,
  attempts integer not null check (attempts > 0),
  expires_at timestamptz not null
);
create index morphly_preview_auth_limits_expiry on morphly_workspace.preview_auth_limits(expires_at);

create table morphly_workspace.conversations (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  mode text not null check (mode in ('chat', 'reason', 'build', 'image', 'research')),
  title text not null check (char_length(title) between 1 and 130),
  primary key (owner_id, id)
);

create table morphly_workspace.run_history (
  owner_id uuid not null,
  thread_id uuid not null,
  run_id uuid not null unique,
  environment text not null check (environment = 'sandbox'),
  prompt text not null check (char_length(prompt) between 1 and 6000),
  attachment_name text check (char_length(attachment_name) <= 120),
  created_at timestamptz not null default now(),
  foreign key (owner_id, thread_id) references morphly_workspace.conversations(owner_id, id) on delete cascade,
  foreign key (owner_id, environment, run_id) references morphly_workspace.runs(owner_id, environment, id)
);
create index morphly_history_thread on morphly_workspace.run_history(owner_id, thread_id, created_at desc);
create index morphly_history_owner on morphly_workspace.run_history(owner_id, created_at desc);

create table morphly_workspace.memories (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  content text not null check (char_length(btrim(content)) between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (owner_id, id),
  unique (owner_id, content)
);
create index morphly_memories_recent on morphly_workspace.memories(owner_id, created_at desc);

alter table morphly_workspace.runs add column preview_polled_at timestamptz;

alter table morphly_workspace.ledger drop constraint ledger_kind_check, drop constraint ledger_check;
alter table morphly_workspace.ledger add constraint ledger_kind_check
  check (kind in ('reserve', 'charge', 'release', 'purchase', 'grant'));
alter table morphly_workspace.ledger add constraint ledger_reference_check
  check ((kind = 'purchase' and order_id is not null and run_id is null) or
         (kind = 'grant' and environment = 'sandbox' and order_id is null and run_id is null) or
         (kind in ('reserve', 'charge', 'release') and order_id is null and run_id is not null));
create unique index morphly_wallet_initial_grant on morphly_workspace.ledger(owner_id, environment) where kind = 'grant';

alter table morphly_workspace.preview_sessions enable row level security;
alter table morphly_workspace.preview_auth_limits enable row level security;
alter table morphly_workspace.conversations enable row level security;
alter table morphly_workspace.run_history enable row level security;
alter table morphly_workspace.memories enable row level security;

revoke all on morphly_workspace.preview_sessions, morphly_workspace.preview_auth_limits,
  morphly_workspace.conversations, morphly_workspace.run_history, morphly_workspace.memories
  from public, anon, authenticated, service_role;
grant select, insert, delete on morphly_workspace.preview_sessions, morphly_workspace.memories to service_role;
grant select, insert, update, delete on morphly_workspace.preview_auth_limits to service_role;
grant select, insert on morphly_workspace.conversations, morphly_workspace.run_history to service_role;
