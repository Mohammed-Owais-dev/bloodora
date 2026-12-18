(async () => {
  const list = $('#list');
  const mapElement = document.querySelector('#camps-map');
  const mapEmpty = document.querySelector('#map-empty');
  list.replaceChildren();
  say('Loading upcoming camps…');
  const camps = await run(Camps.upcoming());
  if (!camps) return;
  if (!camps.length) {
    say('No upcoming camps yet. Check back soon.');
    mapElement.hidden = true;
    mapEmpty.hidden = false;
    return;
  }
  say(`${camps.length} upcoming camp${camps.length === 1 ? '' : 's'}`);
  const located = camps.filter(c => Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng)) && c.lat !== null && c.lng !== null);
  let map = null;
  if (window.L && located.length) {
    map = L.map(mapElement).setView([Number(located[0].lat), Number(located[0].lng)], located.length === 1 ? 13 : 6);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
    const bounds = [];
    for (const c of located) {
      const point = [Number(c.lat), Number(c.lng)];
      bounds.push(point);
      const marker = L.marker(point).addTo(map);
      marker.bindPopup('<strong>' + escapeHtml(c.title) + '</strong><br>' + escapeHtml(c.venue) + ', ' + escapeHtml(c.city));
    }
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
    setTimeout(() => map.invalidateSize(), 100);
  } else {
    mapElement.hidden = true;
    mapEmpty.hidden = false;
    mapEmpty.textContent = located.length ? 'The map could not load. You can still open each camp location in Google Maps.' : 'Camp locations will appear here when organisers add map pins.';
  }
  for (const c of camps) {
    const card = add(list, 'article', '', 'camp-card');
    const top = add(card, 'div', '', 'camp-card-top');
    add(top, 'span', new Date(c.camp_date + 'T00:00:00').toLocaleDateString(), 'camp-date');
    add(top, 'span', c.lat != null && c.lng != null ? 'Pinned location' : 'Location not pinned', 'camp-location-state');
    add(card, 'h2', c.title);
    add(card, 'p', c.venue + ', ' + c.city, 'camp-venue');
    add(card, 'p', 'Organised by ' + c.organizer, 'camp-organizer');
    const actions = add(card, 'div', '', 'camp-card-actions');
    if (c.lat != null && c.lng != null) {
      const directions = add(actions, 'a', 'Get directions ↗', 'camp-directions');
      directions.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(c.lat + ',' + c.lng);
      directions.target = '_blank'; directions.rel = 'noopener noreferrer';
    } else {
      const search = add(actions, 'a', 'Search venue in Maps ↗', 'camp-directions');
      search.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.venue + ', ' + c.city);
      search.target = '_blank'; search.rel = 'noopener noreferrer';
    }
    const button = add(actions, 'button', 'I’m interested', 'btn');
    button.type = 'button';
    button.onclick = async () => {
      button.disabled = true;
      try {
        const user = await requireUser();
        if (!user) { button.disabled = false; return; }
        const { error } = await db.from('camp_interest').upsert({ camp_id: c.id, user_id: user.id }, { onConflict: 'camp_id,user_id', ignoreDuplicates: true });
        if (error) { say('Could not save your interest: ' + error.message); button.disabled = false; return; }
        button.textContent = 'Interest saved';
        say('Your interest in “' + c.title + '” has been saved.');
      } catch (error) { say(error.message || 'Please log in to save your interest.'); button.disabled = false; }
    };
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
})();