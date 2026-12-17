alter table public.donors add column if not exists lat double precision;
alter table public.donors add column if not exists lng double precision;

create unique index if not exists notifications_user_request_uidx
  on public.notifications (user_id, request_id);
create index if not exists donors_available_blood_group_idx
  on public.donors (blood_group) where available = true;
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

grant select, update on public.notifications to authenticated;

create or replace function public.new_account()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m jsonb := new.raw_user_meta_data;
begin
  if m->>'full_name' is null then return new; end if;
  if coalesce(m->>'terms','') <> 'true' then raise exception 'Terms not accepted'; end if;

  insert into public.accounts (user_id, full_name, mobile, blood_group, dob, gender, state, district, city, pin)
  values (new.id, m->>'full_name', m->>'mobile', m->>'blood_group', (m->>'dob')::date,
          m->>'gender', m->>'state', m->>'district', m->>'city', m->>'pin');

  if m->>'donor' = 'true' then
    insert into public.donors (user_id, name, phone, blood_group, city, available, lat, lng)
    values (new.id, m->>'full_name', m->>'mobile', m->>'blood_group',
            coalesce(nullif(m->>'donor_location',''), m->>'city'), true,
            nullif(m->>'donor_lat','')::double precision,
            nullif(m->>'donor_lng','')::double precision);
  end if;
  return new;
end;
$$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;