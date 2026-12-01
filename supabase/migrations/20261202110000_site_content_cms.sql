create table if not exists public.site_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('article', 'certificate', 'job')),
  content_id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  is_published boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (content_type, content_id)
);

create index if not exists site_content_published_type_updated_idx
  on public.site_content (content_type, updated_at desc)
  where is_published = true;

alter table public.site_content enable row level security;

drop policy if exists "Anyone reads published site content" on public.site_content;
create policy "Anyone reads published site content"
  on public.site_content
  for select
  to anon, authenticated
  using (
    is_published
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Admins manage site content" on public.site_content;
create policy "Admins manage site content"
  on public.site_content
  for all
  to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
