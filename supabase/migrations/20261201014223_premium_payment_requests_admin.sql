create table public.premium_payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null default 'Premium Mahasiswa' check (plan = 'Premium Mahasiswa'),
  amount_idr integer not null default 19000 check (amount_idr = 19000),
  payment_method text not null default 'DANA' check (payment_method = 'DANA'),
  payer_name text not null check (length(trim(payer_name)) between 2 and 120),
  transfer_reference text not null check (length(trim(transfer_reference)) between 3 and 120),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  admin_note text
);

create index premium_payment_requests_user_created_idx
  on public.premium_payment_requests (user_id, created_at desc);
create index premium_payment_requests_status_created_idx
  on public.premium_payment_requests (status, created_at desc);

alter table public.premium_payment_requests enable row level security;

revoke all on public.premium_payment_requests from anon, authenticated;
grant select, insert on public.premium_payment_requests to authenticated;
grant update (status, reviewed_at, reviewed_by, admin_note)
  on public.premium_payment_requests to authenticated;

create policy "Users view their own payment requests"
  on public.premium_payment_requests
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Admins view all payment requests"
  on public.premium_payment_requests
  for select
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Users submit their own DANA payment request"
  on public.premium_payment_requests
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and reviewed_at is null
    and reviewed_by is null
    and admin_note is null
  );

create policy "Admins review payment requests"
  on public.premium_payment_requests
  for update
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
