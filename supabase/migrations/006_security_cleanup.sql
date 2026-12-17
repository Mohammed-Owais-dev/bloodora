drop index if exists public.notifications_user_request_uidx;

create or replace function public.touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.check_donor() from public, anon, authenticated;
revoke all on function public.new_account() from public, anon, authenticated;