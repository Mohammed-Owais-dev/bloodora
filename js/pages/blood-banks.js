const map = createMap();
const nearby = L.featureGroup().addTo(map);
let banks = [];

function pin(lat, lng, text, color) {
  const label = document.createElement('span');
  label.textContent = text;
  return L.circleMarker([lat, lng], { color }).bindPopup(label);
}

function show() {
  $('#list').replaceChildren();
  say(banks.length ? '' : 'No verified blood banks listed yet.');
  for (const b of banks) {
    const card = add($('#list'), 'article', '', 'bank');
    add(card, 'h3', b.name);
    add(card, 'p', `${b.address}, ${b.city}`);
    add(card, 'a', `Call ${b.phone}`).href = `tel:${b.phone}`;
    add(card, 'span', ' ');
    add(card, 'a', 'Get directions').href = directions(b.lat, b.lng);
    pin(b.lat, b.lng, b.name, '#e11d3f').addTo(map);
  }
}

async function findNearby(lat, lng) {
  const at = `(around:5000,${lat},${lng})`;
  const query = `[out:json][timeout:25];(nwr["amenity"="hospital"]${at};nwr["healthcare"="blood_bank"]${at};);out center 30;`;
  const servers = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  for (const url of servers) {
    try {
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`server replied ${res.status}`);
      const { elements } = await res.json();
      nearby.clearLayers();
      for (const p of elements) {
        pin(p.lat ?? p.center.lat, p.lon ?? p.center.lon, `${p.tags?.name || 'Unnamed place'} (unverified)`, '#2563eb').addTo(nearby);
      }
      return say(`${elements.length} nearby places shown in blue.`);
    } catch (e) {
      console.warn(url, e.message);
    }
  }
  say('Nearby hospital search is busy. Try again in a few minutes.');
}

$('#near').onclick = () => navigator.geolocation.getCurrentPosition(({ coords }) => {
  const here = L.latLng(coords.latitude, coords.longitude);
  banks.sort((a, b) => here.distanceTo([a.lat, a.lng]) - here.distanceTo([b.lat, b.lng]));
  map.setView(here, 13);
  show();
  findNearby(here.lat, here.lng);
}, () => say('Allow location access to find places near you.'));

run(Banks.verified()).then(data => { if (data) { banks = data; show(); } });