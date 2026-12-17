(async () => {
  const user = await requireUser();
  const list = $('#list');
  async function load() {
    say('Loading notifications…');
    const { data, error } = await db.from('notifications').select('id,request_id,blood_group,hospital,city,units,contact,created_at,read_at').order('created_at', { ascending: false }).limit(100);
    if (error) return say(`Could not load notifications: ${error.message}`);
    list.replaceChildren();
    if (!data.length) return say('You have no notifications yet.');
    const unread = data.filter(n => !n.read_at).length;
    say(`${unread} unread notification(s)`);
    for (const n of data) {
      const card = add(list, 'article', '', 'bank');
      add(card, 'h3', `${n.blood_group} blood request in ${n.city}`);
      add(card, 'p', `${n.hospital} needs ${n.units} unit(s). Contact: ${n.contact}`);
      add(card, 'small', new Date(n.created_at).toLocaleString());
      if (!n.read_at) {
        const button = add(card, 'button', 'Mark as read', 'btn');
        button.type = 'button';
        button.onclick = async () => {
          const { error: updateError } = await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id);
          if (updateError) return say(`Could not update notification: ${updateError.message}`);
          load();
        };
      } else add(card, 'small', 'Read');
    }
  }
  await load();
  db.channel('my-notifications').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + user.id }, payload => {
    if (payload.new.user_id) load();
  }).subscribe();
})();