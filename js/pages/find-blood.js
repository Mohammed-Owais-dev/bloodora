const form = document.querySelector('.search');
const results = document.getElementById('results');
const map = createMap();
const pins = L.featureGroup().addTo(map);
let entries = [];          // every verified bank with its stock
let markers = new Map();   // bank id -> map marker

function suggestions(query) {
  const q = BankView.norm(query);
  if (q.length < 2) return [];
  const head = q.slice(0, 3);
  const places = new Set(entries.flatMap(e => [e.bank.city, e.bank.name]));
  return [...places].filter(p => BankView.norm(p).includes(head)).slice(0, 5);
}

function render({ fit = true } = {}) {
  const group = form.group.value;
  const query = form.city.value.trim();
  const found = entries.filter(e => BankView.matches(e.bank, query));

  // Banks that have the group available come first
  const rank = e => ({ ok: 0, no: 1, none: 2 }[BankView.state(e, group)]);
  found.sort((a, b) => rank(a) - rank(b) || BankView.availableGroups(b).length - BankView.availableGroups(a).length || a.bank.name.localeCompare(b.bank.name));

  results.replaceChildren();
  pins.clearLayers();
  markers = new Map();

  const label = group ? `${group} blood` : 'blood';
  const where = query ? ` matching “${query}”` : '';
  const live = found.filter(e => BankView.state(e, group) === 'ok').length;
  $('#msg').textContent = found.length
    ? `${found.length} blood bank${found.length === 1 ? '' : 's'}${where} · ${live} with ${label} available`
    : '';

  if (!found.length) {
    const box = BankView.el(results, 'div', '', 'empty');
    const alt = suggestions(query);
    BankView.el(box, 'p', entries.length
      ? `No blood banks match “${query}”. Try fewer letters or a nearby city${alt.length ? ', or pick one below' : ''}.`
      : 'No verified blood banks are listed yet.');
    for (const s of alt) {
      const b = BankView.el(box, 'button', s, 'suggest');
      b.type = 'button';
      b.onclick = () => { form.city.value = s; render(); };
    }
    return;
  }

  for (const entry of found) {
    const card = BankView.card(entry, group);
    results.append(card);

    const state = BankView.state(entry, group);
    const text = group || String(BankView.availableGroups(entry).length);
    const marker = bloodPin(entry.bank.lat, entry.bank.lng, text, state)
      .bindPopup(() => BankView.popup(entry, group), { minWidth: 240 })
      .addTo(pins);
    markers.set(entry.bank.id, marker);

    // Clicking a card (not its buttons) jumps to its pin
    card.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      map.setView([entry.bank.lat, entry.bank.lng], Math.max(map.getZoom(), 14), { animate: true });
      marker.openPopup();
      document.getElementById('map').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    card.tabIndex = 0;
    card.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === card) card.click(); });
  }

  if (fit) {
    const bounds = pins.getBounds();
    if (found.length === 1) map.setView(bounds.getCenter(), 14);
    else map.fitBounds(bounds, { maxZoom: 14, padding: [40, 40] });
  }
}

async function load() {
  $('#msg').textContent = 'Loading blood banks…';
  const [banks, stock] = await Promise.all([run(Banks.verified()), run(Inventory.all())]);
  if (!banks || !stock) return;
  entries = BankView.combine(banks, stock);

  const list = document.getElementById('places');
  for (const p of new Set(entries.flatMap(e => [e.bank.city, e.bank.name]))) list.append(new Option(p));
  render();
}

let timer;
form.addEventListener('submit', e => { e.preventDefault(); render(); });
form.city.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 150); });
form.group.addEventListener('change', () => render());

const params = new URLSearchParams(location.search);
form.city.value = params.get('city') || params.get('q') || '';
if (BankView.groups.includes(params.get('group'))) form.group.value = params.get('group');
load();
