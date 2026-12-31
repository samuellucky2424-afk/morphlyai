-- Vidu jobs check a quote at admission and debit only once the provider publishes the bill.
-- Other providers and existing Vidu holds keep their original accounting.
alter table morphly_workspace.wallets
  drop constraint wallets_available_check,
  add constraint wallets_available_check check (available between -9007199254740991 and 9007199254740991);

alter table morphly_workspace.runs
  drop constraint runs_reserved_check,
  drop constraint runs_check,
  add constraint runs_credit_accounting_check check (
    (provider = 'vidu' and tariff_version = 'vidu-direct-2x-v1' and reserved = 0
      and charged between 0 and 9007199254740991)
    or (tariff_version <> 'vidu-direct-2x-v1' and reserved between 1 and 9007199254740991
      and charged between 0 and reserved)
  );

alter table morphly_workspace.ledger
  drop constraint ledger_available_delta_check,
  add constraint ledger_available_delta_check check (
    case when kind in ('reserve', 'referral_reversal') then available_delta = -credits
      when kind = 'charge' then available_delta in (0, -credits)
      else available_delta = credits end
  );

create function morphly_workspace.settle_studio_direct(
  p_run uuid, p_status text, p_credits numeric, p_result jsonb
) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_run morphly_workspace.runs%rowtype;
begin
  if p_status is null or p_status not in ('complete', 'failed', 'cancelled')
     or p_credits is null or p_credits not between 0 and 9007199254740991
     or p_credits <> round(p_credits, 9)
     or (p_status <> 'complete' and p_credits <> 0)
     or (p_credits > 0 and p_result is null) then
    raise exception 'Invalid Studio charge' using errcode = '22023';
  end if;

  select * into v_run from morphly_workspace.runs
    where id = p_run and provider = 'vidu' and tariff_version = 'vidu-direct-2x-v1';
  if not found then return false; end if;
  perform 1 from morphly_workspace.wallets
    where owner_id = v_run.owner_id and environment = v_run.environment for update;
  select * into strict v_run from morphly_workspace.runs where id = p_run for update;
  if v_run.status in ('complete', 'failed', 'cancelled')
     or (p_status = 'complete' and v_run.status <> 'submitted') then
    return false;
  end if;

  update morphly_workspace.runs
    set status = p_status, charged = p_credits, result = p_result, dispatch_input = null where id = p_run;

  if p_credits > 0 then
    -- The cleared balance can be negative when the confirmed bill exceeds the estimate.
    -- This blocks further paid jobs, and future top-ups naturally pay down the balance.
    update morphly_workspace.wallets set available = available - p_credits
      where owner_id = v_run.owner_id and environment = v_run.environment;
    insert into morphly_workspace.ledger (owner_id, environment, run_id, kind, credits, available_delta)
    values (v_run.owner_id, v_run.environment, p_run, 'charge', p_credits, -p_credits);
  end if;
  return true;
end;
$$;

revoke all on function morphly_workspace.settle_studio_direct(uuid, text, numeric, jsonb) from public, anon, authenticated;
grant execute on function morphly_workspace.settle_studio_direct(uuid, text, numeric, jsonb) to service_role;
