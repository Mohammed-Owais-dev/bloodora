-- Admins may read donor records for dashboard management.
create policy "admins read donors" on public.donors
  for select to authenticated using (public.is_admin());
-- Allow admins to manage stock for all banks.
create policy "admins manage inventory" on public.inventory
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
