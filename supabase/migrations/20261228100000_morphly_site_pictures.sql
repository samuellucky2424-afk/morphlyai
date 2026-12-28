-- Photos made for the website builder. Morphly makes photos only when this table exists.
create table morphly_workspace.site_pictures (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null references morphly_workspace.runs(id),
  type text not null check (type in ('image/jpeg', 'image/webp')),
  content bytea not null check (octet_length(content) between 1 and 2000000),
  created_at timestamptz not null default now()
);
create index morphly_site_pictures_owner on morphly_workspace.site_pictures(owner_id, created_at desc);
create index morphly_site_pictures_run on morphly_workspace.site_pictures(run_id);
-- JPEG data is already compressed.
alter table morphly_workspace.site_pictures alter column content set storage external;

alter table morphly_workspace.site_pictures enable row level security;
revoke all on morphly_workspace.site_pictures from public, anon, authenticated, service_role;
grant select, insert on morphly_workspace.site_pictures to service_role;
