-- Expand CareerPath schema: profiles, user_progress, institution_inquiries,
-- and stricter integrity constraints on premium_payment_requests.

-- 1. Integrity & anti-duplication guards on premium_payment_requests
create unique index if not exists premium_payment_requests_one_pending_per_user_idx
  on public.premium_payment_requests (user_id)
  where status = 'pending';

create unique index if not exists premium_payment_requests_unique_ref_idx
  on public.premium_payment_requests (lower(trim(transfer_reference)));

create or replace function public.enforce_payment_request_review()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.status <> old.status and new.status in ('approved', 'rejected') then
    new.reviewed_by := auth.uid();
    new.reviewed_at := coalesce(new.reviewed_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_payment_request_review on public.premium_payment_requests;
create trigger trg_enforce_payment_request_review
  before update on public.premium_payment_requests
  for each row
  execute function public.enforce_payment_request_review();

-- 2. User profiles (readable by owner and admins)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  status text not null default 'Mahasiswa',
  interest text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists full_name text not null default '',
  add column if not exists status text not null default 'Mahasiswa',
  add column if not exists interest text not null default '',
  add column if not exists updated_at timestamptz not null default now();

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (id, full_name, email, status, interest, updated_at)
  on public.profiles to authenticated;
grant update (full_name, email, status, interest, updated_at)
  on public.profiles to authenticated;
grant update (id) on public.profiles to authenticated;

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users and admins view profiles" on public.profiles;
create policy "Users and admins view profiles"
  on public.profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

do $$
begin
  if to_regprocedure('public.handle_new_user()') is not null then
    execute 'revoke execute on function public.handle_new_user() from public, anon, authenticated';
  end if;
end;
$$;

revoke execute on function public.enforce_payment_request_review() from public, anon, authenticated;

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Cloud-synced CareerPath user progress
create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_progress enable row level security;

revoke all on public.user_progress from anon, authenticated;
grant select, insert, update, delete on public.user_progress to authenticated;

drop policy if exists "Users manage own progress" on public.user_progress;
create policy "Users manage own progress"
  on public.user_progress
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. Institution inquiries (submitted by visitors or logged-in users, reviewed by admins)
create table if not exists public.institution_inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  institution_name text not null check (length(trim(institution_name)) between 2 and 160),
  contact_email text not null check (length(trim(contact_email)) between 5 and 160),
  estimated_students integer not null check (estimated_students >= 1),
  notes text,
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists institution_inquiries_created_idx
  on public.institution_inquiries (created_at desc);

alter table public.institution_inquiries enable row level security;

revoke all on public.institution_inquiries from anon, authenticated;
grant insert on public.institution_inquiries to anon, authenticated;
grant select, update (status, notes) on public.institution_inquiries to authenticated;

drop policy if exists "Anyone can submit institution inquiry" on public.institution_inquiries;
create policy "Anyone can submit institution inquiry"
  on public.institution_inquiries
  for insert
  to anon, authenticated
  with check (
    status = 'new'
    and (user_id is null or user_id = (select auth.uid()))
  );

drop policy if exists "Admins manage institution inquiries" on public.institution_inquiries;
create policy "Admins manage institution inquiries"
  on public.institution_inquiries
  for select
  to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins update institution inquiries" on public.institution_inquiries;
create policy "Admins update institution inquiries"
  on public.institution_inquiries
  for update
  to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
