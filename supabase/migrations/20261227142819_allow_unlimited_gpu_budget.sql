-- A null limit removes the app's daily cutoff. Keep usage holds so that
-- re-enabling a finite limit still accounts for work accepted during the window.
alter table morphly_workspace.runpod_budget
  alter column limit_cents drop not null;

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
    if not found or (v_budget.limit_cents is not null
      and morphly_workspace.runpod_reserved_micros() + v_budget.per_job_micros > v_budget.limit_cents::bigint * 10000) then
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
