const f = $('form');
const fields = ['full_name','mobile','blood_group','dob','gender','state','district','city','pin'];
const isNew = !!f.password;
let donorLat = null, donorLng = null;
f.dob.max = new Date().toISOString().slice(0, 10);
const values = () => Object.fromEntries(fields.map(k => [k, f[k].value.trim() || null]));
const locationRow = $('#donor-location-row');
const locationMode = f.donor_location_mode;
const manualLocation = f.donor_location;
const locationStatus = $('#donor-location-status');
const currentLocationButton = $('#use-current-location');

function donorMode() {
  f.blood_group.required = f.dob.required = f.donor.checked;
  if (f.available) $('#avail-row').hidden = !f.donor.checked;
  if (locationRow) locationRow.hidden = !f.donor.checked;
  if (manualLocation) {
    const manual = locationMode.value === 'manual';
    manualLocation.required = f.donor.checked && manual;
    $('#manual-location-label').hidden = !manual;
    currentLocationButton.hidden = !f.donor.checked || manual;
  }
}
f.donor.onchange = donorMode;
locationMode?.addEventListener('change', () => {
  donorLat = donorLng = null;
  if (locationStatus) locationStatus.textContent = locationMode.value === 'current'
    ? 'Select “Use my current location” and allow browser location access.'
    : 'Enter the city or area where you can donate.';
  donorMode();
});
currentLocationButton?.addEventListener('click', () => {
  if (!navigator.geolocation) return locationStatus.textContent = 'Location is not supported by this browser. Choose manual location.';
  locationStatus.textContent = 'Getting your location…';
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    donorLat = coords.latitude; donorLng = coords.longitude;
    locationStatus.textContent = 'Current location captured for donor matching.';
  }, () => {
    donorLat = donorLng = null;
    locationStatus.textContent = 'Could not access location. Allow permission or choose manual location.';
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
});

function status(donor) {
  const box = $('#donor-status');
  if (!box) return;
  box.hidden = !donor;
  if (donor) box.textContent = `You are registered as a ${donor.blood_group} donor in ${donor.city}.${donor.available ? '' : ' You are currently paused, so you will not get alerts.'}`;
}
function donorLocation() {
  if (locationMode.value === 'current') {
    if (donorLat == null || donorLng == null) throw new Error('Capture your current location first, or choose manual location.');
    return { city: values().city, lat: donorLat, lng: donorLng };
  }
  const city = manualLocation.value.trim();
  if (!city) throw new Error('Enter your donation city or area.');
  return { city, lat: null, lng: null };
}

f.onsubmit = async e => {
  e.preventDefault();
  say('');
  if (f.donor.checked && !f.blood_group.value) return say('Choose your blood group to register as a donor.');
  if (f.donor.checked && !isDonorAge(f.dob.value)) return say('Blood donor registration is limited to ages 18–65. You can still use the other account features.');
  let donorPlace = null;
  if (f.donor.checked) {
    try { donorPlace = donorLocation(); } catch (err) { return say(err.message); }
  }
  if (isNew) {
    if (f.password.value !== f.confirm.value) return say('The passwords don’t match.');
    const metadata = { ...values(), donor: f.donor.checked, terms: true,
      donor_location: donorPlace?.city ?? null, donor_lat: donorPlace?.lat ?? null, donor_lng: donorPlace?.lng ?? null };
    const { data, error } = await Auth.signUp(f.email.value, f.password.value, metadata);
    if (error) return say(error.message);
    if (!data.session) return say('Account created. Check your email to confirm it, then log in' + (f.donor.checked ? ' to finish donor registration.' : '.'));
    location.href = `account.html?registered=${f.donor.checked ? 'donor' : '1'}`;
    return;
  }
  const user = await requireUser();
  const v = values();
  if (!await run(db.from('accounts').upsert({ user_id: user.id, ...v }))) return;
  if (f.donor.checked) {
    const row = { user_id: user.id, name: v.full_name, phone: v.mobile, blood_group: v.blood_group,
      city: donorPlace.city, lat: donorPlace.lat, lng: donorPlace.lng, available: f.available.checked };
    if (!await run(Donors.save(row))) return;
    status(row);
    say('Donor registration saved. A blood bank or qualified medical team must confirm eligibility before donation.');
  } else {
    if (!await run(Donors.remove(user.id))) return;
    status(null);
    say('Account saved. You are not listed as a donor.');
  }
};

if (isNew) {
  db.auth.getSession().then(({ data }) => { if (data.session) location.replace('account.html#donor'); });
} else (async () => {
  const user = await requireUser();
  const a = await run(db.from('accounts').select().eq('user_id', user.id));
  const d = await run(Donors.get(user.id));
  if (a?.[0]) { fields.forEach(k => f[k].value = a[0][k] ?? ''); f.terms.checked = true; }
  f.donor.checked = !!d?.length;
  if (d?.length) {
    f.available.checked = d[0].available;
    if (d[0].lat != null && d[0].lng != null) {
      locationMode.value = 'current'; donorLat = d[0].lat; donorLng = d[0].lng;
      locationStatus.textContent = 'Saved current location is available.';
    } else {
      locationMode.value = 'manual'; manualLocation.value = d[0].city || '';
    }
  }
  donorMode();
  if (d?.length) status(d[0]);
  const reg = new URLSearchParams(location.search).get('registered');
  if (reg === 'donor') say('Welcome! Your account and donor registration are ready.');
  else if (reg) say('Welcome! Your account is ready. You can register as a donor when eligible.');
  else if (location.hash === '#donor' && !d?.length) {
    $('#donor').scrollIntoView({ behavior: 'smooth' });
    say('To register as a donor, complete your blood group, date of birth and donation location. Donor eligibility is ages 18–65.');
  }
})();
donorMode();