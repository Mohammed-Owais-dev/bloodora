const Camps = {
  upcoming: () => db.from('camps').select('*').gte('camp_date', new Date().toISOString().slice(0, 10)).order('camp_date'),
  join: async id => {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return { error: new Error('Please log in first.') };
    return db.from('camp_interest').upsert({ camp_id: id, user_id: session.user.id }, { onConflict: 'camp_id,user_id', ignoreDuplicates: true });
  }
};