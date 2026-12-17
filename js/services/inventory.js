const Inventory = {
  // All stock rows for verified banks (RLS hides the rest); matched to banks in the browser
  all: () => db.from('inventory').select('bank_id, blood_group, available, updated_at').range(0, 4999),
  search: (group, city) => db.from('inventory')
    .select('available, updated_at, blood_banks!inner(name, address, phone, lat, lng, city)')
    .eq('blood_group', group).ilike('blood_banks.city', city),
  list: group => {
    const q = db.from('inventory').select('*, blood_banks!inner(name, city)').order('updated_at', { ascending: false });
    return group ? q.eq('blood_group', group) : q;
  },
  forBank: id => db.from('inventory').select().eq('bank_id', id).order('blood_group'),
  save: row => db.from('inventory').upsert(row)
};
