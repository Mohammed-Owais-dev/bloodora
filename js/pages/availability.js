// map.js defines createMap, which needs Leaflet; this page never calls it, only uses directions().
let entries = [];

function render() {
  const group = $('#group').value;
  const found = entries.filter(e => BankView.matches(e.bank, $('#place').value));

  // Tiles: how many of the matching banks have each group available (click to filter)
  $('#tiles').replaceChildren();
  for (const g of BankView.groups) {
    const n = found.filter(e => e.stock[g]?.available).length;
    const t = BankView.el($('#tiles'), 'button', '', 'tile');
    t.type = 'button';
    t.setAttribute('aria-pressed', g === group);
    BankView.el(t, 'strong', g);
    BankView.el(t, 'small', `${n} bank${n === 1 ? '' : 's'}`);
    t.onclick = () => { $('#group').value = group === g ? '' : g; render(); };
  }

  const rank = e => ({ ok: 0, no: 1, none: 2 }[BankView.state(e, group)]);
  found.sort((a, b) => rank(a) - rank(b) || a.bank.name.localeCompare(b.bank.name));

  $('#list').replaceChildren();
  say(found.length ? '' : entries.length
    ? 'No blood banks match your search. Try fewer letters or clear the place.'
    : 'No verified blood banks have reported stock yet.');
  for (const e of found) $('#list').append(BankView.card(e, group));
}

(async () => {
  const [banks, stock] = await Promise.all([run(Banks.verified()), run(Inventory.all())]);
  if (!banks || !stock) return;
  entries = BankView.combine(banks, stock);
  for (const p of new Set(entries.flatMap(e => [e.bank.city, e.bank.name]))) $('#places').append(new Option(p));
  render();
})();

$('#group').onchange = render;
let timer;
$('#place').oninput = () => { clearTimeout(timer); timer = setTimeout(render, 150); };
