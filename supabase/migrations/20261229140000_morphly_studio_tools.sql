-- Creative Studio adds more tools beyond Video — Ads, Drama and Avatar all run as Vidu video jobs
-- (provider 'vidu', added in the previous migration) under their own run/conversation modes. Widen
-- the mode checks to accept them. 'edit' (Video Edit) is included so the constraint is ready for the
-- future real-time S3-Editing tool; it does not create async runs today.
alter table morphly_workspace.runs drop constraint runs_mode_check;
alter table morphly_workspace.runs add constraint runs_mode_check
  check (mode in ('chat', 'reason', 'build', 'image', 'research', 'code', 'video', 'ads', 'drama', 'avatar', 'edit'));
alter table morphly_workspace.conversations drop constraint conversations_mode_check;
alter table morphly_workspace.conversations add constraint conversations_mode_check
  check (mode in ('chat', 'reason', 'build', 'image', 'research', 'code', 'video', 'ads', 'drama', 'avatar', 'edit'));
