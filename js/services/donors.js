const Donors = {
  get: id => db.from('donors').select('*').eq('user_id', id),
  save: row => db.from('donors').upsert(row),
  remove: id => db.from('donors').delete().eq('user_id', id)
};