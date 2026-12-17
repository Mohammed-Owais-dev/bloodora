// Shared helpers that turn blood banks + their stock into cards, popups and search matches.
// All text goes in through textContent, so nothing from the database is ever run as HTML.
const BankView = {
  groups: ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],

  el(parent, tag, text = '', cls = '') {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    parent?.append(e);
    return e;
  },

  // "Vijayawada" -> "vijayawada"; ignores case, accents, punctuation and extra spaces
  norm: s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim(),

  // Every word typed must appear somewhere in name, city or address, so "vijaya" finds Vijayawada
  matches(bank, query) {
    const q = BankView.norm(query);
    if (!q) return true;
    const hay = BankView.norm(`${bank.name} ${bank.city} ${bank.address}`);
    return q.split(' ').every(word => hay.includes(word));
  },

  // banks + stock rows -> [{ bank, stock: { 'O+': { available, updated_at } } }]
  combine(banks, stockRows) {
    const byId = new Map(banks.map(b => [b.id, { bank: b, stock: {} }]));
    for (const r of stockRows) {
      const entry = byId.get(r.bank_id);
      if (entry) entry.stock[r.blood_group] = { available: r.available, updated_at: r.updated_at };
    }
    return [...byId.values()];
  },

  availableGroups: entry => BankView.groups.filter(g => entry.stock[g]?.available),

  // 'ok' | 'no' | 'none' for one group, or for "any group" when group is empty
  state(entry, group) {
    if (group) return entry.stock[group] ? (entry.stock[group].available ? 'ok' : 'no') : 'none';
    if (BankView.availableGroups(entry).length) return 'ok';
    return Object.keys(entry.stock).length ? 'no' : 'none';
  },

  timeAgo(iso) {
    const mins = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    if (mins < 1440) return `${Math.round(mins / 60)} hr ago`;
    if (mins < 43200) return `${Math.round(mins / 1440)} days ago`;
    return new Date(iso).toLocaleDateString();
  },

  latest(entry) {
    const times = Object.values(entry.stock).map(s => +new Date(s.updated_at));
    return times.length ? new Date(Math.max(...times)).toISOString() : null;
  },

  // Row of all 8 groups: red = available, struck-through = unavailable, faint = not reported
  chips(parent, entry, highlight) {
    const wrap = BankView.el(parent, 'div', '', 'chips');
    for (const g of BankView.groups) {
      const s = BankView.state(entry, g);
      const chip = BankView.el(wrap, 'span', g, `chip chip-${s}${g === highlight ? ' chip-hl' : ''}`);
      chip.title = `${g}: ${{ ok: 'available', no: 'unavailable', none: 'not reported' }[s]}`;
    }
    return wrap;
  },

  actions(parent, bank) {
    const row = BankView.el(parent, 'div', '', 'actions');
    const call = BankView.el(row, 'a', `Call ${bank.phone}`, 'act act-call');
    call.href = `tel:${String(bank.phone).replace(/[^\d+]/g, '')}`;
    const dir = BankView.el(row, 'a', 'Get directions', 'act act-dir');
    dir.href = directions(bank.lat, bank.lng);
    dir.target = '_blank';
    dir.rel = 'noopener';
    return row;
  },

  // Full result card
  card(entry, group = '') {
    const { bank } = entry;
    const state = BankView.state(entry, group);
    const card = BankView.el(null, 'article', '', `bank result result-${state}`);
    const head = BankView.el(card, 'div', '', 'result-head');
    const title = BankView.el(head, 'div');
    BankView.el(title, 'h3', bank.name);
    BankView.el(title, 'p', `${bank.address}, ${bank.city}`, 'addr');

    const badge = BankView.el(head, 'div', '', `badge badge-${state}`);
    if (group) {
      BankView.el(badge, 'strong', group);
      BankView.el(badge, 'small', { ok: 'Available', no: 'Unavailable', none: 'Not reported' }[state]);
    } else {
      const n = BankView.availableGroups(entry).length;
      BankView.el(badge, 'strong', String(n));
      BankView.el(badge, 'small', n === 1 ? 'group available' : 'groups available');
    }

    BankView.chips(card, entry, group);
    const when = BankView.latest(entry);
    BankView.el(card, 'p', when ? `Stock updated ${BankView.timeAgo(when)}` : 'No stock reported yet', 'meta');
    BankView.actions(card, bank);
    return card;
  },

  // Content of the map popup
  popup(entry, group = '') {
    const box = document.createElement('div');
    box.className = 'pop';
    BankView.el(box, 'strong', entry.bank.name);
    BankView.el(box, 'p', `${entry.bank.address}, ${entry.bank.city}`, 'addr');
    BankView.chips(box, entry, group);
    BankView.actions(box, entry.bank);
    return box;
  }
};
