const f = $('form');
const fields = ['full_name','mobile','blood_group','dob','gender','state','district','city','pin'];
const isNew = !!f.password;
f.dob.max = new Date().toLocaleDateString('en-CA');
const values = () => Object.fromEntries(fields.map(k => [k, f[k].value.trim() || null]));

// Donor-only fields: required, and the "available" switch, only appear when donating
function donorMode() {
  f.blood_group.required = f.dob.required = f.donor.checked;
  if (f.available) $('#avail-row').hidden = !f.donor.checked;
}
f.donor.onchange = donorMode;

function status(donor) {
  const box = $('#donor-status');
  if (!box) return;
  box.hidden = !donor;
  if (donor) box.textContent = `You are registered as a ${f.blood_group.value} donor in ${f.city.value}.${donor.available ? '' : ' You are currently paused, so you will not get alerts.'}`;
}

f.onsubmit = async e => {
  e.preventDefault();
  say('');
  if (f.donor.checked && !f.blood_group.value) return say('Choose your blood group to register as a donor.');
  if (f.donor.checked && !isDonorAge(f.dob.value)) return say('Donors must be 18 to 65 years old. Untick the donor box to continue without it.');
  if (isNew) {
    if (f.password.value !== f.confirm.value) return say('The passwords don’t match.');
    const { data, error } = await Auth.signUp(f.email.value, f.password.value, { ...values(), donor: f.donor.checked, terms: true });
    if (error) return say(error.message);
    if (!data.session) return say('Account created. Check your email to confirm it, then log in' + (f.donor.checked ? ' to finish becoming a donor.' : '.'));
    location.href = `account.html?registered=${f.donor.checked ? 'donor' : '1'}`;
    return;
  }
  const user = await requireUser();
  const v = values();
  if (!await run(db.from('accounts').upsert({ user_id: user.id, ...v }))) return;
  if (f.donor.checked) {
    const row = { user_id: user.id, name: v.full_name, phone: v.mobile, blood_group: v.blood_group, city: v.city, available: f.available.checked };
    if (!await run(Donors.save(row))) return;
    status(row);
    say('Thank you! You are registered as a donor.');
  } else {
    if (!await run(Donors.remove(user.id))) return;
    status(null);
    say('Account saved. You are not listed as a donor.');
  }
};

if (isNew) {
  // Already logged in? Skip the sign-up form and go to the account page
  db.auth.getSession().then(({ data }) => { if (data.session) location.replace('account.html#donor'); });
} else (async () => {
  const user = await requireUser();
  const a = await run(db.from('accounts').select().eq('user_id', user.id));
  const d = await run(Donors.get(user.id));
  if (a?.[0]) { fields.forEach(k => f[k].value = a[0][k] ?? ''); f.terms.checked = true; }
  f.donor.checked = !!d?.length;
  if (d?.length) f.available.checked = d[0].available;
  donorMode();
  if (d?.length) status(d[0]);

  const reg = new URLSearchParams(location.search).get('registered');
  if (reg === 'donor') say('Welcome! Your account is ready and you are registered as a donor.');
  else if (reg) say('Welcome! Your account is ready. Tick “register as a blood donor” below whenever you want to donate.');
  else if (location.hash === '#donor' && !d?.length) {
    $('#donor').scrollIntoView({ behavior: 'smooth' });
    say('Tick “I want to register as a blood donor”, fill in your blood group and date of birth, then save.');
  }
})();
donorMode();
