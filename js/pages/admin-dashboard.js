(async () => {
  const user = await requireUser();
  const me = await run(Auth.role(user.id));
  if (me?.[0]?.role !== 'admin') return say('This page is for admins only.');
  async function show() {
    const banks = await run(Banks.pending());
    const reqs = await run(Requests.pending());
    if (!banks || !reqs) return;
    $('#list').replaceChildren();
    say(`${banks.length} banks and ${reqs.length} requests waiting.`);
    const item = (text, actions) => {
      const card = add($('#list'), 'article', '', 'bank');
      add(card, 'p', text);
      for (const [label, action] of actions)
        add(card, 'button', label, 'btn').onclick = async () => {
          if (await run(action())) show();
        };
    };
    banks.forEach(b => item(`Bank: ${b.name}, ${b.city}, ${b.phone}`, [['Verify bank', () => Banks.verify(b.id)]]));
    reqs.forEach(r => item(`Request: ${r.blood_group}, ${r.units} units, ${r.hospital}, ${r.contact}`,
      [['Approve and notify donors', async () => {
        const res = await Requests.setStatus(r.id, 'verified');
        return res.error ? res : Requests.notify(r.id);
      }], ['Reject as suspicious', () => Requests.setStatus(r.id, 'rejected')]]));
  }
  show();
})();
