create schema morphly_workspace;
revoke all on schema morphly_workspace from public, anon, authenticated;
grant usage on schema morphly_workspace to service_role;

create table morphly_workspace.wallets (
  owner_id uuid not null references auth.users(id),
  environment text not null check (environment in ('sandbox', 'live')),
  available bigint not null default 0 check (available between 0 and 9007199254740991),
  primary key (owner_id, environment)
);

create table morphly_workspace.runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  environment text not null,
  request_id uuid not null,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  mode text not null check (mode in ('chat', 'reason', 'build', 'image', 'research')),
  provider text not null check (provider in ('demo', 'runpod')),
  endpoint_id text,
  provider_job_id text,
  dispatch_input jsonb,
  tariff_version text not null,
  status text not null default 'reserved'
    check (status in ('reserved', 'dispatching', 'unknown', 'submitted', 'complete', 'failed', 'cancelled')),
  reserved bigint not null check (reserved between 1 and 9007199254740991),
  charged bigint not null default 0 check (charged between 0 and reserved),
  result jsonb,
  created_at timestamptz not null default now(),
  foreign key (owner_id, environment) references morphly_workspace.wallets(owner_id, environment),
  unique (owner_id, environment, id),
  unique (owner_id, environment, request_id),
  unique (provider, endpoint_id, provider_job_id),
  check (provider <> 'runpod' or endpoint_id is not null),
  check (status <> 'submitted' or provider_job_id is not null)
);

create index morphly_runs_queue on morphly_workspace.runs(environment, status, created_at)
  where status in ('reserved', 'dispatching', 'unknown', 'submitted');

create table morphly_workspace.credit_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  environment text not null,
  request_id uuid not null,
  pack_id text not null,
  amount_minor bigint not null check (amount_minor between 1 and 9007199254740991),
  currency text not null check (currency in ('NGN', 'USD')),
  credits bigint not null check (credits between 1 and 9007199254740991),
  checkout_id text,
  checkout_url text,
  charge_id text,
  event_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  foreign key (owner_id, environment) references morphly_workspace.wallets(owner_id, environment),
  unique (owner_id, environment, id),
  unique (owner_id, environment, request_id),
  unique (environment, checkout_id),
  unique (environment, charge_id),
  unique (environment, event_id),
  check (paid_at is null or (checkout_id is not null and charge_id is not null and event_id is not null))
);

create table morphly_workspace.ledger (
  id bigint generated always as identity primary key,
  owner_id uuid not null,
  environment text not null,
  run_id uuid,
  order_id uuid,
  kind text not null check (kind in ('reserve', 'charge', 'release', 'purchase')),
  credits bigint not null check (credits > 0),
  available_delta bigint not null,
  created_at timestamptz not null default now(),
  foreign key (owner_id, environment) references morphly_workspace.wallets(owner_id, environment),
  foreign key (owner_id, environment, run_id) references morphly_workspace.runs(owner_id, environment, id),
  foreign key (owner_id, environment, order_id) references morphly_workspace.credit_orders(owner_id, environment, id),
  unique (run_id, kind),
  unique (order_id, kind),
  check ((kind = 'purchase' and order_id is not null and run_id is null) or
         (kind <> 'purchase' and order_id is null and run_id is not null)),
  check (available_delta = case kind when 'reserve' then -credits when 'charge' then 0 else credits end)
);

create index morphly_ledger_wallet on morphly_workspace.ledger(owner_id, environment, id desc);

alter table morphly_workspace.wallets enable row level security;
alter table morphly_workspace.runs enable row level security;
alter table morphly_workspace.credit_orders enable row level security;
alter table morphly_workspace.ledger enable row level security;
revoke all on all tables in schema morphly_workspace from public, anon, authenticated, service_role;
revoke all on all sequences in schema morphly_workspace from public, anon, authenticated, service_role;
grant select, insert, update on morphly_workspace.wallets, morphly_workspace.runs, morphly_workspace.credit_orders to service_role;
grant select, insert on morphly_workspace.ledger to service_role;
grant usage on sequence morphly_workspace.ledger_id_seq to service_role;

create function morphly_workspace.reserve_run(
  p_owner uuid, p_environment text, p_request uuid, p_hash text, p_mode text,
  p_provider text, p_endpoint text, p_tariff text, p_credits bigint, p_input jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_run morphly_workspace.runs%rowtype;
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

  update morphly_workspace.wallets set available = available - p_credits
    where owner_id = p_owner and environment = p_environment and available >= p_credits and p_credits > 0;
  if not found then
    raise exception 'Insufficient available credits' using errcode = 'P0001';
  end if;
  insert into morphly_workspace.runs(owner_id, environment, request_id, request_hash, mode, provider, endpoint_id,
    tariff_version, reserved, dispatch_input)
  values(p_owner, p_environment, p_request, p_hash, p_mode, p_provider, p_endpoint, p_tariff, p_credits, p_input)
  returning * into v_run;
  insert into morphly_workspace.ledger(owner_id, environment, run_id, kind, credits, available_delta)
  values(p_owner, p_environment, v_run.id, 'reserve', p_credits, -p_credits);
  return v_run.id;
end;
$$;

create function morphly_workspace.settle_run(
  p_run uuid, p_status text, p_credits bigint, p_result jsonb
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  v_run morphly_workspace.runs%rowtype;
  v_release bigint;
begin
  if p_status is null or p_status not in ('complete', 'failed', 'cancelled') or p_credits is null or p_credits < 0 then
    raise exception 'Invalid terminal status or charge' using errcode = '22023';
  end if;
  select * into v_run from morphly_workspace.runs where id = p_run;
  if not found then return false; end if;

  perform 1 from morphly_workspace.wallets
    where owner_id = v_run.owner_id and environment = v_run.environment for update;
  select * into strict v_run from morphly_workspace.runs where id = p_run for update;
  if v_run.status in ('complete', 'failed', 'cancelled') then return false; end if;
  if v_run.provider = 'runpod' and
     (v_run.status in ('dispatching', 'unknown') or
      (p_status = 'complete' and v_run.status <> 'submitted')) then
    raise exception 'Runpod outcome requires reconciliation' using errcode = '22023';
  end if;
  if p_credits > v_run.reserved then
    raise exception 'Charge exceeds reservation' using errcode = '22023';
  end if;

  v_release := v_run.reserved - p_credits;
  update morphly_workspace.runs
    set status = p_status, charged = p_credits, result = p_result, dispatch_input = null where id = p_run;
  if p_credits > 0 then
    insert into morphly_workspace.ledger(owner_id, environment, run_id, kind, credits, available_delta)
    values(v_run.owner_id, v_run.environment, p_run, 'charge', p_credits, 0);
  end if;
  if v_release > 0 then
    update morphly_workspace.wallets set available = available + v_release
      where owner_id = v_run.owner_id and environment = v_run.environment;
    insert into morphly_workspace.ledger(owner_id, environment, run_id, kind, credits, available_delta)
    values(v_run.owner_id, v_run.environment, p_run, 'release', v_release, v_release);
  end if;
  return true;
end;
$$;

create function morphly_workspace.credit_checkout(
  p_environment text, p_checkout text, p_charge text, p_event text, p_amount_minor bigint, p_currency text
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  v_order morphly_workspace.credit_orders%rowtype;
begin
  select * into v_order from morphly_workspace.credit_orders
    where environment = p_environment and checkout_id = p_checkout for update;
  if not found then return 'missing'; end if;
  if v_order.amount_minor is distinct from p_amount_minor or v_order.currency is distinct from p_currency
     or nullif(p_charge, '') is null or nullif(p_event, '') is null then
    return 'mismatch';
  end if;
  if v_order.paid_at is not null then
    if v_order.charge_id = p_charge then return 'duplicate'; end if;
    return 'mismatch';
  end if;
  update morphly_workspace.credit_orders set charge_id = p_charge, event_id = p_event, paid_at = now()
    where id = v_order.id;
  update morphly_workspace.wallets set available = available + v_order.credits
    where owner_id = v_order.owner_id and environment = v_order.environment;
  insert into morphly_workspace.ledger(owner_id, environment, order_id, kind, credits, available_delta)
    values(v_order.owner_id, v_order.environment, v_order.id, 'purchase', v_order.credits, v_order.credits);
  return 'credited';
end;
$$;

revoke all on all functions in schema morphly_workspace from public, anon, authenticated;
grant execute on all functions in schema morphly_workspace to service_role;
