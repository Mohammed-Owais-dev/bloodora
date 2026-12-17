// Shared helpers that turn blood banks + their stock into cards, popups and search matches.
const BankView = {
  groups: ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  // Red-cell recipient compatibility: donor groups that may be compatible.
  canReceive: {
    'O-':['O-'], 'O+':['O-','O+'], 'A-':['O-','A-'], 'A+':['O-','O+','A-','A+'],
    'B-':['O-','B-'], 'B+':['O-','O+','B-','B+'],
    'AB-':['O-','A-','B-','AB-'], 'AB+':['O-','O+','A-','A+','B-','B+','AB-','AB+']
  },
  compatibleGroups: recipient => BankView.canReceive[recipient] || [],
  el(parent, tag, text = '', cls = '') {
    const e = document.createElement(tag);
    if (text !== '') e.textContent = text;
    if (cls) e.className = cls;
    parent?.append(e);
    return e;
  },
  norm: s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim(),
  matches(bank, query) {
    const q = BankView.norm(query);
    if (!q) return true;
    const hay = BankView.norm(`${bank.name} ${bank.city} ${bank.address}`);
    return q.split(' ').every(word => hay.includes(word));
  },
  combine(banks, stockRows) {
    const byId = new Map(banks.map(b => [b.id, { bank: b, stock: {} }]));
    for (const r of stockRows) {
      const entry = byId.get(r.bank_id);
      if (entry) entry.stock[r.blood_group] = { available: r.available, updated_at: r.updated_at };
    }
    return [...byId.values()];
  },
  availableGroups: entry => BankView.groups.filter(g => entry.stock[g]?.available),
  state(entry, group) {
    const groups = Array.isArray(group) ? group : group ? [group] : [];
    if (groups.length) {
      const reported = groups.filter(g => entry.stock[g]);
      if (reported.some(g => entry.stock[g].available)) return 'ok';
      return reported.length ? 'no' : 'none';
    }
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
  chips(parent, entry, highlight) {
    const wrap = BankView.el(parent, 'div', '', 'chips');
    const selected = Array.isArray(highlight) ? highlight : [highlight];
    for (const g of BankView.groups) {
      const s = BankView.state(entry, g);
      const chip = BankView.el(wrap, 'span', g, `chip chip-${s}${selected.includes(g) ? ' chip-hl' : ''}`);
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
    dir.target = '_blank'; dir.rel = 'noopener';
    return row;
  },
  card(entry, group = '') {
    const { bank } = entry;
    const groups = Array.isArray(group) ? group : group ? [group] : [];
    const state = BankView.state(entry, groups);
    const card = BankView.el(null, 'article', '', `bank result result-${state}`);
    const head = BankView.el(card, 'div', '', 'result-head');
    const title = BankView.el(head, 'div');
    BankView.el(title, 'h3', bank.name);
    BankView.el(title, 'p', `${bank.address}, ${bank.city}`, 'addr');
    const badge = BankView.el(head, 'div', '', `badge badge-${state}`);
    if (groups.length) {
      BankView.el(badge, 'strong', groups.join(' / '));
      BankView.el(badge, 'small', { ok: 'Compatible stock available', no: 'No compatible stock', none: 'Not reported' }[state]);
    } else {
      const n = BankView.availableGroups(entry).length;
      BankView.el(badge, 'strong', String(n));
      BankView.el(badge, 'small', n === 1 ? 'group available' : 'groups available');
    }
    BankView.chips(card, entry, groups);
    const when = BankView.latest(entry);
    BankView.el(card, 'p', when ? `Stock updated ${BankView.timeAgo(when)}` : 'No stock reported yet', 'meta');
    BankView.actions(card, bank);
    return card;
  },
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