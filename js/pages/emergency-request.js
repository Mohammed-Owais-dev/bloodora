(async () => {
  const user = await requireUser();
  const f = $('form');
  async function show() {
    const rows = await run(Requests.mine());
    if (!rows) return;
    $('#list').replaceChildren();
    rows.forEach(r => {
      const card = add($('#list'), 'article', '', 'bank');
      add(card, 'h3', `${r.blood_group} request · ${r.status}`);
      add(card, 'p', `${r.units} unit(s) at ${r.hospital}, ${r.city}. Contact: ${r.contact}`);
      add(card, 'small', new Date(r.created_at).toLocaleString());
    });
  }
  f.onsubmit = async e => {
    e.preventDefault();
    const button = f.querySelector('button[type="submit"],button:not([type])');
    button.disabled = true;
    const result = await db.from('requests').insert({
      user_id: user.id, city: f.city.value.trim(), blood_group: f.group.value,
      hospital: f.hospital.value.trim(), units: Number(f.units.value), contact: f.contact.value.trim()
    }).select('id').single();
    button.disabled = false;
    if (result.error) return say(`Could not submit request: ${result.error.message}`);
    f.reset();
    say('Request submitted for verification. Once approved, compatible registered donors will receive an in-app notification. Contact the hospital or blood bank directly in urgent situations.');
    await show();
  };
  await show();
})();