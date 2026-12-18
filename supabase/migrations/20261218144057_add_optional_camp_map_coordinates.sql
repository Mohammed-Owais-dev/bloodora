alter table public.camps
  add column if not exists lat double precision,
  add column if not exists lng double precision;

alter table public.camps
  add constraint camps_latitude_range
    check (lat is null or lat between -90 and 90),
  add constraint camps_longitude_range
    check (lng is null or lng between -180 and 180);
