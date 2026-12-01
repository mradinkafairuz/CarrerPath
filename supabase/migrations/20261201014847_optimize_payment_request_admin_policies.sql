create index premium_payment_requests_reviewed_by_idx
  on public.premium_payment_requests (reviewed_by);

drop policy "Users view their own payment requests"
  on public.premium_payment_requests;
drop policy "Admins view all payment requests"
  on public.premium_payment_requests;
drop policy "Admins review payment requests"
  on public.premium_payment_requests;

create policy "Users and admins view payment requests"
  on public.premium_payment_requests
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "Admins review payment requests"
  on public.premium_payment_requests
  for update
  to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
