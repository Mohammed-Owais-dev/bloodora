const Camps = {
  upcoming: () => db.from('camps').select()
    .gte('camp_date', new Date().toLocaleDateString('en-CA')).order('camp_date'),
  join: id => db.from('camp_interest').upsert({ camp_id: id }, { ignoreDuplicates: true })
};
