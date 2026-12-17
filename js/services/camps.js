const Camps = {
  upcoming: () => db.from('camps').select('*').gte('camp_date', new Date().toISOString().slice(0, 10)).order('camp_date'),
  join: id => db.from('camp_interest').upsert({ camp_id: id, user_id: undefined }, { onConflict: 'camp_id,user_id', ignoreDuplicates: true })
};