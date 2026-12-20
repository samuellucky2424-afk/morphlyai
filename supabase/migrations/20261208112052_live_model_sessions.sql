alter table morphly_workspace.runs
  add column purpose text not null default 'inference' check (purpose in ('inference', 'activation')),
  add column activity_at timestamptz;

create index morphly_live_activity on morphly_workspace.runs(owner_id, endpoint_id, activity_at desc)
  where environment = 'live' and activity_at is not null;

alter table morphly_workspace.run_history drop constraint run_history_environment_check;
alter table morphly_workspace.run_history add constraint run_history_environment_check
  check (environment in ('sandbox', 'live'));

alter table morphly_workspace.ledger drop constraint ledger_reference_check;
alter table morphly_workspace.ledger add constraint ledger_reference_check
  check ((kind = 'purchase' and order_id is not null and run_id is null) or
         (kind = 'grant' and order_id is null and run_id is null) or
         (kind in ('reserve', 'charge', 'release') and order_id is null and run_id is not null));
