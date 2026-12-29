-- Creative Studio adds the Vidu "Solution" tools: Short Drama Ads (dramaads), Short Play / narrated
-- drama (shortplay) and Music Video (mv) run as async Vidu tasks under their own modes, so the mode
-- checks must accept them. Trending Replicate (trending) and E-commerce (ecom) are shown but gated
-- (no self-serve pipeline yet); they are included so the constraint is ready when they ship.
alter table morphly_workspace.runs drop constraint runs_mode_check;
alter table morphly_workspace.runs add constraint runs_mode_check
  check (mode in ('chat', 'reason', 'build', 'image', 'research', 'code', 'video', 'ads', 'drama', 'avatar', 'edit',
    'dramaads', 'shortplay', 'mv', 'trending', 'ecom'));
alter table morphly_workspace.conversations drop constraint conversations_mode_check;
alter table morphly_workspace.conversations add constraint conversations_mode_check
  check (mode in ('chat', 'reason', 'build', 'image', 'research', 'code', 'video', 'ads', 'drama', 'avatar', 'edit',
    'dramaads', 'shortplay', 'mv', 'trending', 'ecom'));
