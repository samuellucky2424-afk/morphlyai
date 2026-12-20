alter table morphly_workspace.wallets alter column available type numeric(25,9);
alter table morphly_workspace.runs
  alter column reserved type numeric(25,9),
  alter column charged type numeric(25,9);
alter table morphly_workspace.ledger
  alter column credits type numeric(25,9),
  alter column available_delta type numeric(25,9);
alter table morphly_workspace.runs drop constraint runs_provider_check;
alter table morphly_workspace.runs add constraint runs_provider_check
  check (provider in ('demo', 'runpod', 'experiential'));
alter table morphly_workspace.runs add constraint experiential_requires_model
  check (provider <> 'experiential' or endpoint_id is not null);

create function morphly_workspace.settle_experiential_run(
  p_run uuid, p_credits numeric, p_result jsonb
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  v_run morphly_workspace.runs%rowtype;
  v_release numeric(25,9);
begin
  if p_credits is null or p_credits < 0 or p_credits <> round(p_credits, 9) or p_result is null then
    raise exception 'Invalid metered charge' using errcode = '22023';
  end if;
  select * into v_run from morphly_workspace.runs where id = p_run and provider = 'experiential';
  if not found then return false; end if;
  perform 1 from morphly_workspace.wallets
    where owner_id = v_run.owner_id and environment = v_run.environment for update;
  select * into strict v_run from morphly_workspace.runs where id = p_run for update;
  if v_run.status <> 'submitted' then return false; end if;
  if p_credits > v_run.reserved then
    raise exception 'Metered charge exceeds reservation' using errcode = '22023';
  end if;
  v_release := v_run.reserved - p_credits;
  update morphly_workspace.runs
    set status = 'complete', charged = p_credits, result = p_result, dispatch_input = null where id = p_run;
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

revoke all on function morphly_workspace.settle_experiential_run(uuid, numeric, jsonb)
  from public, anon, authenticated;
grant execute on function morphly_workspace.settle_experiential_run(uuid, numeric, jsonb) to service_role;

create index morphly_experiential_rate on morphly_workspace.runs(owner_id, created_at desc)
  where environment = 'live' and provider = 'experiential';
