create table morphly_workspace.admin_credit_grants (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id),
  owner_id uuid not null references auth.users(id),
  request_id uuid not null,
  credits integer not null check (credits between 1 and 250000),
  reason text not null check (char_length(btrim(reason)) between 3 and 300),
  created_at timestamptz not null default now(),
  unique (actor_id, request_id),
  unique (owner_id, id)
);

alter table morphly_workspace.admin_credit_grants enable row level security;
revoke all on morphly_workspace.admin_credit_grants from public, anon, authenticated, service_role;
grant select, insert on morphly_workspace.admin_credit_grants to service_role;

alter table morphly_workspace.ledger
  add column admin_grant_id uuid,
  add constraint ledger_admin_grant_owner_fkey foreign key (owner_id, admin_grant_id)
    references morphly_workspace.admin_credit_grants(owner_id, id),
  add constraint ledger_admin_grant_once unique (admin_grant_id),
  drop constraint ledger_kind_check,
  drop constraint ledger_reference_check,
  add constraint ledger_kind_check check (kind in ('reserve','charge','release','purchase','grant','admin_grant')),
  add constraint ledger_reference_check check (
    (kind = 'admin_grant' and environment = 'live' and admin_grant_id is not null and order_id is null and run_id is null)
    or (admin_grant_id is null and (
      (kind = 'purchase' and order_id is not null and run_id is null)
      or (kind = 'grant' and order_id is null and run_id is null)
      or (kind in ('reserve','charge','release') and order_id is null and run_id is not null)
    ))
  );
