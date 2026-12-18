(async () => {
  const user = await requireUser();
  const list = document.getElementById('list');
  const message = document.getElementById('msg');
  const totalCount = document.getElementById('total-count');
  const unreadCount = document.getElementById('unread-count');
  const filters = [...document.querySelectorAll('[data-filter]')];
  let notifications = [];
  let activeFilter = 'all';

  const setMessage = (value) => { message.textContent = value; };
  const make = (tag, className, value) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
  };
  const formatDate = (value) => new Date(value).toLocaleString([], {
    dateStyle: 'medium', timeStyle: 'short'
  });

  function render() {
    const unread = notifications.filter(item => !item.read_at).length;
    totalCount.textContent = notifications.length;
    unreadCount.textContent = unread;
    setMessage(unread ? `${unread} unread update${unread === 1 ? '' : 's'}` : 'You’re all caught up.');
    const visible = notifications.filter(item => activeFilter === 'all' || !item.read_at);
    list.replaceChildren();

    if (!notifications.length) {
      const empty = make('div', 'notification-empty');
      empty.append(make('span', 'empty-mark', '♡'));
      empty.append(make('h3', '', 'Nothing here yet'));
      empty.append(make('p', '', 'When a blood request matches your profile, it will appear here.'));
      list.append(empty);
      return;
    }
    if (!visible.length) {
      const empty = make('div', 'notification-empty');
      empty.append(make('h3', '', 'No unread notifications'));
      empty.append(make('p', '', 'You have read all your updates. Switch to All to see them again.'));
      list.append(empty);
      return;
    }

    visible.forEach(item => {
      const card = make('article', `notification-card${item.read_at ? ' is-read' : ' is-unread'}`);
      const marker = make('div', 'notification-marker', '♥');
      marker.setAttribute('aria-hidden', 'true');
      const content = make('div', 'notification-content');
      const top = make('div', 'notification-card-top');
      top.append(make('span', 'blood-group-pill', item.blood_group || 'Blood'));
      top.append(make('time', 'notification-time', formatDate(item.created_at)));
      content.append(top);
      content.append(make('h3', '', `${item.blood_group || 'Blood'} request in ${item.city || 'your area'}`));
      content.append(make('p', 'notification-description', `${item.hospital || 'A hospital'} needs ${item.units ?? '—'} unit(s).`));
      const contact = make('p', 'notification-contact', `Contact: ${item.contact || 'Not provided'}`);
      content.append(contact);
      if (!item.read_at) {
        const action = make('button', 'mark-read-btn', 'Mark as read');
        action.type = 'button';
        action.addEventListener('click', async () => {
          action.disabled = true;
          action.textContent = 'Updating…';
          const { error } = await db.from('notifications')
            .update({ read_at: new Date().toISOString() }).eq('id', item.id);
          if (error) {
            action.disabled = false;
            action.textContent = 'Try again';
            setMessage('Could not update this notification. Please try again.');
            return;
          }
          item.read_at = new Date().toISOString();
          render();
        });
        content.append(action);
      } else {
        content.append(make('span', 'read-label', '✓ Read'));
      }
      card.append(marker, content);
      list.append(card);
    });
  }

  filters.forEach(button => button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    filters.forEach(filter => {
      const selected = filter === button;
      filter.classList.toggle('active', selected);
      filter.setAttribute('aria-pressed', String(selected));
    });
    render();
  }));

  async function load() {
    setMessage('Loading your updates…');
    const { data, error } = await db.from('notifications')
      .select('id,request_id,blood_group,hospital,city,units,contact,created_at,read_at')
      .order('created_at', { ascending: false }).limit(100);
    if (error) {
      setMessage('Could not load notifications. Please refresh and try again.');
      return;
    }
    notifications = data || [];
    render();
  }

  await load();
  db.channel('my-notifications')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + user.id }, payload => {
      if (payload.new.user_id) load();
    }).subscribe();
})();