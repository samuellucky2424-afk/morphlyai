-- The price of one Morphly credit in kobo, set in the admin app. The newest row is the current
-- price, and earlier rows are kept as history. Top-ups and Creative Studio both read it.
create table morphly_workspace.credit_prices (
  id bigint generated always as identity primary key,
  currency text not null default 'NGN' check (currency = 'NGN'),
  minor_per_credit integer not null check (minor_per_credit between 100 and 100000),
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table morphly_workspace.credit_prices enable row level security;
revoke all on morphly_workspace.credit_prices from public, anon, authenticated, service_role;
grant select, insert on morphly_workspace.credit_prices to service_role;

-- Start at today's price, 14 naira.
insert into morphly_workspace.credit_prices (minor_per_credit) values (1400);
