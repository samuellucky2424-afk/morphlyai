-- Allow Code conversations and runs. Tool progress is kept in runs.dispatch_input
-- while a run is open, and settle_run clears it, which also revokes the run's tool token.
alter table morphly_workspace.runs
  drop constraint runs_mode_check,
  add constraint runs_mode_check check (mode in ('chat', 'reason', 'build', 'image', 'research', 'code'));

alter table morphly_workspace.conversations
  drop constraint conversations_mode_check,
  add constraint conversations_mode_check check (mode in ('chat', 'reason', 'build', 'image', 'research', 'code'));
