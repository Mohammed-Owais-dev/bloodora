create table blood_banks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text not null,
  phone text not null,
  lat double precision not null,
  lng double precision not null,
  verified boolean not null default false
);
create table inventory (
  bank_id uuid references blood_banks on delete cascade,
  blood_group text not null check (blood_group in ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  available boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (bank_id, blood_group)
);
alter table blood_banks enable row level security;
alter table inventory enable row level security;
create policy "public reads verified banks" on blood_banks for select using (verified);
create policy "public reads verified stock" on inventory for select
  using (exists (select 1 from blood_banks b where b.id = bank_id and b.verified));
