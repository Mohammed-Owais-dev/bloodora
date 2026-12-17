-- Test data only. Run after the migrations.
with bank as (
  insert into blood_banks (name, city, address, phone, lat, lng, verified)
  values ('Test Blood Bank', 'Vijayawada', 'Test address', '0000000000', 16.5062, 80.6480, true)
  returning id
)
insert into inventory (bank_id, blood_group, available)
select id, g, true from bank, unnest(array['O+','A+','B+']) g;
insert into camps (title, organizer, venue, city, camp_date)
values ('Test Donation Camp', 'Test organiser', 'Test hall', 'Vijayawada', current_date + 14);
