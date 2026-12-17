const form = document.querySelector('.search');
const results = document.getElementById('results');
const map = createMap();
const pins = L.featureGroup().addTo(map);
let entries = [];
function suggestions(query) {
  const q = BankView.norm(query);
  if (q.length < 2) return [];
  const head = q.slice(0, 3);
  return [...new Set(entries.flatMap(e => [e.bank.city, e.bank.name]))].filter(p => BankView.norm(p).includes(head)).slice(0, 5);
}
function render({ fit = true } = {}) {
  const recipient = form.group.value;
  const compatible = BankView.compatibleGroups(recipient);
  const query = form.city.value.trim();
  const found = entries.filter(e => BankView.matches(e.bank, query));
  const rank = e => ({ ok: 0, no: 1, none: 2 }[BankView.state(e, compatible)]);
  found.sort((a, b) => rank(a) - rank(b) ||
    BankView.availableGroups(b).filter(g => compatible.includes(g)).length -
    BankView.availableGroups(a).filter(g => compatible.includes(g)).length ||
    a.bank.name.localeCompare(b.bank.name));
  results.replaceChildren(); pins.clearLayers();
  const compatibility = document.getElementById('compatibility');
  if (recipient) {
    compatibility.hidden = false;
    compatibility.textContent = `For a ${recipient} recipient, compatible red-cell donor groups are: ${compatible.join(', ')}. A hospital must confirm compatibility by cross-match.`;
  } else { compatibility.hidden = true; compatibility.textContent = ''; }
  const live = found.filter(e => BankView.state(e, compatible) === 'ok').length;
  $('#msg').textContent = found.length ? `${found.length} blood bank(s) found · ${live} with compatible stock` : '';
  if (!found.length) {
    const box = BankView.el(results, 'div', '', 'empty'), alt = suggestions(query);
    BankView.el(box, 'p', entries.length ? `No blood banks match “${query}”. Try fewer letters or a nearby city.` : 'No verified blood banks are listed yet.');
    for (const place of alt) {
      const button = BankView.el(box, 'button', place, 'suggest'); button.type = 'button';
      button.onclick = () => { form.city.value = place; render(); };
    }
    return;
  }
  for (const entry of found) {
    const card = BankView.card(entry, compatible); results.append(card);
    const state = BankView.state(entry, compatible);
    const marker = bloodPin(entry.bank.lat, entry.bank.lng, recipient || 'Blood', state)
      .bindPopup(() => BankView.popup(entry, compatible), { minWidth: 240 }).addTo(pins);
    card.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      map.setView([entry.bank.lat, entry.bank.lng], Math.max(map.getZoom(), 14), { animate: true });
      marker.openPopup(); document.getElementById('map').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    card.tabIndex = 0;
    card.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === card) card.click(); });
  }
  if (fit && pins.getLayers().length) {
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
  for (const place of new Set(entries.flatMap(e => [e.bank.city, e.bank.name]))) list.append(new Option(place));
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