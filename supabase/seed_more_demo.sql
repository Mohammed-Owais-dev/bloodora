-- OPTIONAL demo data so you can try search, map pins and availability with several places.
-- Run in the Supabase SQL Editor after the migrations. Replace with real banks for production.
with b as (
  insert into blood_banks (name, city, address, phone, lat, lng, verified) values
   ('Government General Hospital Blood Bank','Vijayawada','Governorpet','08662223333',16.5193,80.6305,true),
   ('Indian Red Cross Blood Bank','Vijayawada','Benz Circle',  '08662577777',16.4990,80.6560,true),
   ('Guntur Blood Centre','Guntur','Brodipet','08632222222',16.3067,80.4365,true),
   ('Visakha Blood Bank','Visakhapatnam','Waltair Main Road','08912555555',17.7231,83.3012,true)
  returning id
)
insert into inventory (bank_id, blood_group, available)
select b.id, g, (random() > .35) from b, unnest(array['O+','O-','A+','A-','B+','B-','AB+','AB-']) g
on conflict do nothing;
