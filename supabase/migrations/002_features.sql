create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('supplier','admin')),
  bank_id uuid references blood_banks
);
create table donors (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null, phone text not null, blood_group text not null,
  city text not null, available boolean not null default false
);
create table requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  blood_group text not null, hospital text not null,
  units int not null check (units between 1 and 20), contact text not null,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  created_at timestamptz not null default now()
);
create table camps (
  id uuid primary key default gen_random_uuid(),
  title text not null, organizer text not null, venue text not null,
  city text not null, camp_date date not null
);
create table camp_interest (
  camp_id uuid references camps on delete cascade,
  user_id uuid default auth.uid() references auth.users on delete cascade,
  primary key (camp_id, user_id)
);
create function is_admin() returns boolean language sql security definer set search_path = public
  as $$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

alter table profiles enable row level security;
alter table donors enable row level security;
alter table requests enable row level security;
alter table camps enable row level security;
alter table camp_interest enable row level security;

create policy "own profile" on profiles for select using (id = auth.uid());
create policy "own donor row" on donors for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "create request" on requests for insert with check (user_id = auth.uid() and status = 'pending');
create policy "read request" on requests for select using (user_id = auth.uid() or is_admin());
create policy "admin reviews" on requests for update using (is_admin());
create policy "public reads camps" on camps for select using (true);
create policy "admin manages camps" on camps for all using (is_admin());
create policy "own interest" on camp_interest for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "admin manages banks" on blood_banks for all using (is_admin());
create policy "supplier manages stock" on inventory for all
  using (bank_id = (select bank_id from profiles where id = auth.uid()))
  with check (bank_id = (select bank_id from profiles where id = auth.uid()));

create function touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger inventory_touch before update on inventory for each row execute function touch();
