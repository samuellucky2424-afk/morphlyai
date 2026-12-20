create table morphly_workspace.admin_accounts (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);

create view morphly_workspace.admin_people
  with (security_barrier = true) as
select id, email, created_at, email_confirmed_at
from auth.users;

create table morphly_workspace.invite_codes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  code uuid not null unique default gen_random_uuid()
);

create table morphly_workspace.referrals (
  invited_id uuid primary key references auth.users(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (invited_id <> inviter_id)
);

create table morphly_workspace.feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('bug', 'idea', 'billing', 'other')),
  message text not null check (char_length(btrim(message)) between 5 and 2000),
  created_at timestamptz not null default now()
);

alter table morphly_workspace.admin_accounts enable row level security;
alter table morphly_workspace.invite_codes enable row level security;
alter table morphly_workspace.referrals enable row level security;
alter table morphly_workspace.feedback enable row level security;

revoke all on morphly_workspace.admin_accounts, morphly_workspace.admin_people, morphly_workspace.invite_codes,
  morphly_workspace.referrals, morphly_workspace.feedback from public, anon, authenticated, service_role;
grant select on morphly_workspace.admin_accounts, morphly_workspace.admin_people to service_role;
grant select, insert on morphly_workspace.invite_codes, morphly_workspace.referrals, morphly_workspace.feedback to service_role;

create index morphly_admin_ledger_recent on morphly_workspace.ledger(created_at desc, id desc)
  where environment = 'live' and kind in ('purchase', 'charge', 'release', 'grant');
create index morphly_admin_orders_paid on morphly_workspace.credit_orders(paid_at desc, id desc)
  where environment = 'live' and paid_at is not null;
create index morphly_admin_orders_recent on morphly_workspace.credit_orders(created_at desc, id desc)
  where environment = 'live';
create index morphly_admin_referrals_recent on morphly_workspace.referrals(created_at desc, invited_id);
create index morphly_admin_feedback_recent on morphly_workspace.feedback(created_at desc, id desc);
create index morphly_feedback_sender_recent on morphly_workspace.feedback(owner_id, created_at desc);
