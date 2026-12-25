create table morphly_workspace.signup_bonus_claims (
  owner_id uuid primary key references auth.users(id),
  email_key text not null unique check (email_key ~ '^[a-f0-9]{64}$'),
  network_key text not null check (network_key ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index signup_bonus_network_recent on morphly_workspace.signup_bonus_claims (network_key, created_at desc);
create index signup_bonus_recent on morphly_workspace.signup_bonus_claims (created_at);

create table morphly_workspace.growth_secrets (
  singleton boolean primary key default true check (singleton),
  identity_key text not null default (gen_random_uuid()::text || gen_random_uuid()::text),
  referral_rewards_enabled boolean not null default false
);
insert into morphly_workspace.growth_secrets default values;

create table morphly_workspace.runpod_budget (
  singleton boolean primary key default true check (singleton),
  limit_cents integer not null check (limit_cents between 0 and 100000),
  per_job_micros integer not null default 375000 check (per_job_micros > 0),
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now()
);
insert into morphly_workspace.runpod_budget (limit_cents) values (1000);

create table morphly_workspace.runpod_budget_holds (
  run_id uuid primary key references morphly_workspace.runs(id),
  amount_micros integer not null check (amount_micros > 0),
  reserved_at timestamptz not null default clock_timestamp()
);
create index runpod_budget_holds_recent on morphly_workspace.runpod_budget_holds (reserved_at);
insert into morphly_workspace.runpod_budget_holds (run_id, amount_micros, reserved_at)
  select id, 375000, created_at from morphly_workspace.runs
  where environment = 'live' and provider = 'runpod' and created_at > now() - interval '24 hours 30 minutes';

create table morphly_workspace.referral_payment_sources (
  payer_key text primary key check (payer_key ~ '^[a-f0-9]{64}$'),
  owner_id uuid not null references auth.users(id)
);

create table morphly_workspace.referral_payment_blocks (
  charge_id text primary key,
  event_id text not null,
  created_at timestamptz not null default now()
);

create table morphly_workspace.referral_rewards (
  invited_id uuid primary key references morphly_workspace.referrals(invited_id),
  inviter_id uuid not null references auth.users(id),
  order_id uuid not null unique references morphly_workspace.credit_orders(id),
  payer_key text not null unique references morphly_workspace.referral_payment_sources(payer_key),
  credited_at timestamptz not null default now(),
  reversed_at timestamptz,
  unique (inviter_id, order_id),
  check (invited_id <> inviter_id)
);

alter table morphly_workspace.wallets
  add column referral_debit bigint not null default 0 check (referral_debit >= 0);

alter table morphly_workspace.ledger
  add column referral_order_id uuid,
  add constraint ledger_referral_owner_fkey foreign key (owner_id, referral_order_id)
    references morphly_workspace.referral_rewards(inviter_id, order_id),
  add constraint ledger_referral_entry_once unique (referral_order_id, kind),
  drop constraint ledger_kind_check,
  drop constraint ledger_reference_check,
  drop constraint ledger_check1,
  add constraint ledger_kind_check check (
    kind in ('reserve','charge','release','purchase','grant','admin_grant','referral_reward','referral_reversal')
  ),
  add constraint ledger_reference_check check (
    (kind in ('referral_reward','referral_reversal') and environment = 'live' and referral_order_id is not null
      and admin_grant_id is null and order_id is null and run_id is null and credits = 300)
    or (referral_order_id is null and (
      (kind = 'admin_grant' and environment = 'live' and admin_grant_id is not null and order_id is null and run_id is null)
      or (admin_grant_id is null and (
        (kind = 'purchase' and order_id is not null and run_id is null)
        or (kind = 'grant' and order_id is null and run_id is null)
        or (kind in ('reserve','charge','release') and order_id is null and run_id is not null)
      ))
    ))
  ),
  add constraint ledger_available_delta_check check (
    available_delta = case when kind in ('reserve','referral_reversal') then -credits
      when kind = 'charge' then 0 else credits end
  );

alter table morphly_workspace.signup_bonus_claims enable row level security;
alter table morphly_workspace.growth_secrets enable row level security;
alter table morphly_workspace.runpod_budget enable row level security;
alter table morphly_workspace.runpod_budget_holds enable row level security;
alter table morphly_workspace.referral_payment_sources enable row level security;
alter table morphly_workspace.referral_payment_blocks enable row level security;
alter table morphly_workspace.referral_rewards enable row level security;

revoke all on morphly_workspace.signup_bonus_claims, morphly_workspace.runpod_budget,
  morphly_workspace.runpod_budget_holds, morphly_workspace.referral_payment_sources,
  morphly_workspace.referral_payment_blocks, morphly_workspace.referral_rewards
  from public, anon, authenticated, service_role;
grant select, insert on morphly_workspace.signup_bonus_claims, morphly_workspace.runpod_budget_holds,
  morphly_workspace.referral_payment_sources, morphly_workspace.referral_payment_blocks to service_role;
grant select, update on morphly_workspace.runpod_budget to service_role;
grant select, insert, update on morphly_workspace.referral_rewards to service_role;
revoke all on morphly_workspace.growth_secrets from public, anon, authenticated, service_role;
grant select on morphly_workspace.growth_secrets to service_role;

create function morphly_workspace.promo_identity(email text) returns text
language sql immutable strict security invoker set search_path = '' as $$
  select case when split_part(lower(email), '@', 2) in ('gmail.com', 'googlemail.com')
    then replace(split_part(split_part(lower(email), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else lower(email) end
$$;

create function morphly_workspace.reward_referral(p_charge text, p_payer_key text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_order morphly_workspace.credit_orders%rowtype;
  v_inviter uuid;
begin
  if p_payer_key is null then return; end if;
  select * into v_order from morphly_workspace.credit_orders
    where environment = 'live' and charge_id = p_charge and paid_at is not null;
  if not found then return; end if;

  insert into morphly_workspace.referral_payment_sources (payer_key, owner_id)
    values (p_payer_key, v_order.owner_id) on conflict do nothing;
  if not exists (select 1 from morphly_workspace.growth_secrets where referral_rewards_enabled) then return; end if;

  insert into morphly_workspace.referral_rewards (invited_id, inviter_id, order_id, payer_key)
    select r.invited_id, r.inviter_id, v_order.id, p_payer_key
    from morphly_workspace.referrals r
    join morphly_workspace.admin_people invited on invited.id = r.invited_id
    join morphly_workspace.admin_people inviter on inviter.id = r.inviter_id
    join morphly_workspace.referral_payment_sources p
      on p.payer_key = p_payer_key and p.owner_id = invited.id
    where r.invited_id = v_order.owner_id and r.created_at <= v_order.paid_at
      and invited.email_confirmed_at is not null and inviter.email_confirmed_at is not null
      and inviter.created_at < invited.created_at
      and morphly_workspace.promo_identity(inviter.email) <> morphly_workspace.promo_identity(invited.email)
      and not exists (select 1 from morphly_workspace.referral_payment_blocks b where b.charge_id = p_charge)
      and not exists (
        select 1 from morphly_workspace.credit_orders earlier where earlier.owner_id = v_order.owner_id
          and earlier.environment = 'live' and earlier.paid_at is not null and earlier.id <> v_order.id)
    on conflict do nothing returning inviter_id into v_inviter;
  if not found then return; end if;
  update morphly_workspace.wallets set available = available + 300
    where owner_id = v_inviter and environment = 'live';
  insert into morphly_workspace.ledger (owner_id, environment, referral_order_id, kind, credits, available_delta)
    values (v_inviter, 'live', v_order.id, 'referral_reward', 300, 300);
end;
$$;

create function morphly_workspace.reverse_referral(p_charge text, p_event text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_reward morphly_workspace.referral_rewards%rowtype;
begin
  insert into morphly_workspace.referral_payment_blocks (charge_id, event_id)
    values (p_charge, p_event) on conflict do nothing;
  update morphly_workspace.referral_rewards rewards set reversed_at = now()
    from morphly_workspace.credit_orders o
    where o.id = rewards.order_id and o.environment = 'live' and o.charge_id = p_charge
      and rewards.reversed_at is null returning rewards.* into v_reward;
  if not found then return; end if;
  update morphly_workspace.wallets set referral_debit = referral_debit + 300
    where owner_id = v_reward.inviter_id and environment = 'live';
  insert into morphly_workspace.ledger (owner_id, environment, referral_order_id, kind, credits, available_delta)
    values (v_reward.inviter_id, 'live', v_reward.order_id, 'referral_reversal', 300, -300);
end;
$$;

revoke all on function morphly_workspace.promo_identity(text),
  morphly_workspace.reward_referral(text, text), morphly_workspace.reverse_referral(text, text)
  from public, anon, authenticated;
grant execute on function morphly_workspace.promo_identity(text),
  morphly_workspace.reward_referral(text, text), morphly_workspace.reverse_referral(text, text) to service_role;

-- At $0.75/hour, reserve 30 minutes per job: 14-minute TTL, 15 minutes idle, and 1 minute of margin.
-- Count the full hold for any overlapping rolling day, including jobs accepted by older deployments.
create function morphly_workspace.runpod_reserved_micros() returns bigint
language sql security invoker set search_path = '' as $$
  select coalesce(sum(h.amount_micros), 0)
  from morphly_workspace.runpod_budget_holds h
  join morphly_workspace.runs r on r.id = h.run_id
  where h.reserved_at > clock_timestamp() - interval '24 hours 30 minutes'
    and (r.status not in ('failed', 'cancelled') or r.dispatch_input is not null)
$$;

create or replace function morphly_workspace.reserve_run(
  p_owner uuid, p_environment text, p_request uuid, p_hash text, p_mode text,
  p_provider text, p_endpoint text, p_tariff text, p_credits bigint, p_input jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_run morphly_workspace.runs%rowtype;
  v_budget morphly_workspace.runpod_budget%rowtype;
  v_metered boolean := p_environment = 'live' and p_provider = 'runpod';
begin
  perform 1 from morphly_workspace.wallets
    where owner_id = p_owner and environment = p_environment for update;
  select * into v_run from morphly_workspace.runs
    where owner_id = p_owner and environment = p_environment and request_id = p_request;
  if found then
    if v_run.request_hash is distinct from p_hash then
      raise exception 'Request ID has different input' using errcode = '22023';
    end if;
    return v_run.id;
  end if;

  if v_metered then
    select * into v_budget from morphly_workspace.runpod_budget where singleton for update;
    if not found or morphly_workspace.runpod_reserved_micros() + v_budget.per_job_micros > v_budget.limit_cents::bigint * 10000 then
      raise exception 'RunPod daily budget reached' using errcode = 'P0002';
    end if;
  end if;

  update morphly_workspace.wallets set available = available - p_credits
    where owner_id = p_owner and environment = p_environment and available - referral_debit >= p_credits and p_credits > 0;
  if not found then
    raise exception 'Insufficient available credits' using errcode = 'P0001';
  end if;
  insert into morphly_workspace.runs (owner_id, environment, request_id, request_hash, mode, provider, endpoint_id,
    tariff_version, reserved, dispatch_input)
    values (p_owner, p_environment, p_request, p_hash, p_mode, p_provider, p_endpoint, p_tariff, p_credits, p_input)
    returning * into v_run;
  insert into morphly_workspace.ledger (owner_id, environment, run_id, kind, credits, available_delta)
    values (p_owner, p_environment, v_run.id, 'reserve', p_credits, -p_credits);
  if v_metered then
    insert into morphly_workspace.runpod_budget_holds (run_id, amount_micros)
      values (v_run.id, v_budget.per_job_micros);
  end if;
  return v_run.id;
end;
$$;

revoke all on function morphly_workspace.runpod_reserved_micros() from public, anon, authenticated;
grant execute on function morphly_workspace.runpod_reserved_micros() to service_role;

create function morphly_workspace.require_live_signup_claim() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from morphly_workspace.signup_bonus_claims where owner_id = new.owner_id) then
    raise exception 'A verified claim is required for a signup bonus' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function morphly_workspace.require_live_signup_claim() from public, anon, authenticated;
grant execute on function morphly_workspace.require_live_signup_claim() to service_role;
create trigger ledger_require_live_signup_claim before insert on morphly_workspace.ledger
  for each row when (new.environment = 'live' and new.kind = 'grant')
  execute function morphly_workspace.require_live_signup_claim();
-- Enable after deploying the signup flow that records claims.
alter table morphly_workspace.ledger disable trigger ledger_require_live_signup_claim;
