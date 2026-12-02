-- Professional Admin CMS, Feature Flags, Site Settings, and Analytics Read Access

-- 1. Allow admins to read user_progress for aggregate analytics & user support
drop policy if exists "Users manage own progress" on public.user_progress;

create policy "Users and admins read progress"
  on public.user_progress
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "Users insert own progress"
  on public.user_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update own progress"
  on public.user_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete own progress"
  on public.user_progress
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Global application settings & feature toggles
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.app_settings enable row level security;

revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;

drop policy if exists "Anyone can read app settings" on public.app_settings;
create policy "Anyone can read app settings"
  on public.app_settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins manage app settings" on public.app_settings;
create policy "Admins manage app settings"
  on public.app_settings
  for all
  to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- 3. Dynamic CMS content overrides/additions (careers, jobs, certificates, articles, interview)
create table if not exists public.cms_content (
  id text primary key,
  kind text not null check (kind in ('career', 'job', 'certificate', 'article', 'interview')),
  payload jsonb not null,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create index if not exists cms_content_kind_active_idx
  on public.cms_content (kind, is_active, updated_at desc);

alter table public.cms_content enable row level security;

revoke all on public.cms_content from anon, authenticated;
grant select on public.cms_content to anon, authenticated;
grant insert, update, delete on public.cms_content to authenticated;

drop policy if exists "Public reads active cms content" on public.cms_content;
create policy "Public reads active cms content"
  on public.cms_content
  for select
  to anon, authenticated
  using (
    is_active = true
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Admins manage cms content" on public.cms_content;
create policy "Admins manage cms content"
  on public.cms_content
  for all
  to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
