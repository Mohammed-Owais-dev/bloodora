const Banks = {
  verified: () => db.from('blood_banks').select().eq('verified', true),
  pending: () => db.from('blood_banks').select().eq('verified', false),
  verify: id => db.from('blood_banks').update({ verified: true }).eq('id', id)
};
