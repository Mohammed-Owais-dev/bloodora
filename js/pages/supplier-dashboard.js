(async () => {
  const user = await requireUser();
  const f = $('form');
  const rows = await run(Auth.role(user.id));
  const bank = rows?.[0]?.bank_id;
  if (!bank) { f.hidden = true; return say('Your account isn’t linked to a blood bank. Ask an admin to link it.'); }
  async function show() {
    const stock = await run(Inventory.forBank(bank));
    $('#list').replaceChildren();
    stock?.forEach(s => add($('#list'), 'article', `${s.blood_group}: ${s.available ? 'Available' : 'Unavailable'}`, 'bank'));
  }
  f.onsubmit = async e => {
    e.preventDefault();
    if (await run(Inventory.save({ bank_id: bank, blood_group: f.group.value, available: f.available.checked }))) { say('Stock saved.'); show(); }
  };
  show();
})();
