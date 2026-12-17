create table accounts (
  user_id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  blood_group text check (blood_group in ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  dob date,
  gender text,
  state text not null,
  district text not null,
  city text not null,
  pin text not null check (pin ~ '^[1-9][0-9]{5}$'),
  terms_accepted_at timestamptz not null default now()
);
alter table accounts enable row level security;
create policy "own account" on accounts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Donors need a blood group and must be 18 to 65
create function check_donor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from accounts where user_id = new.user_id
      and blood_group is not null
      and extract(year from age(dob)) between 18 and 65) then
    raise exception 'Complete your blood group and date of birth (age 18 to 65) in My account';
  end if;
  return new;
end $$;
create trigger donor_check before insert or update on donors
  for each row execute function check_donor();

-- Create the account (and donor record) when someone signs up
create function new_account() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := new.raw_user_meta_data;
begin
  if m->>'full_name' is null then return new; end if;
  if coalesce(m->>'terms','') <> 'true' then raise exception 'Terms not accepted'; end if;
  insert into accounts (user_id, full_name, mobile, blood_group, dob, gender, state, district, city, pin)
  values (new.id, m->>'full_name', m->>'mobile', m->>'blood_group', (m->>'dob')::date,
          m->>'gender', m->>'state', m->>'district', m->>'city', m->>'pin');
  if m->>'donor' = 'true' then
    insert into donors (user_id, name, phone, blood_group, city, available)
    values (new.id, m->>'full_name', m->>'mobile', m->>'blood_group', m->>'city', true);
  end if;
  return new;
end $$;
create trigger on_signup after insert on auth.users
  for each row execute function new_account();
