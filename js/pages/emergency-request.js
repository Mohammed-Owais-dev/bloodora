(async () => {
  await requireUser();
  const f = $('form');
  async function show() {
    const rows = await run(Requests.mine());
    $('#list').replaceChildren();
    rows?.forEach(r => add($('#list'), 'article', `${r.blood_group}, ${r.units} units at ${r.hospital}: ${r.status}`, 'bank'));
  }
  f.onsubmit = async e => {
    e.preventDefault();
    const ok = await run(Requests.create({
      city: f.city.value,
      blood_group: f.group.value, hospital: f.hospital.value,
      units: Number(f.units.value), contact: f.contact.value
    }));
    if (ok) { f.reset(); say('Request sent for verification. Call nearby blood banks now, don’t wait.'); show(); }
  };
  show();
})();
