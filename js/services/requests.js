const Requests = {
  mine: () => db.from('requests').select().order('created_at', { ascending: false }),
  pending: () => db.from('requests').select().eq('status', 'pending'),
  create: row => db.from('requests').insert(row),
  setStatus: (id, status) => db.from('requests').update({ status }).eq('id', id),
  notify: id => db.functions.invoke('notify-donors', { body: { requestId: id } })
};
