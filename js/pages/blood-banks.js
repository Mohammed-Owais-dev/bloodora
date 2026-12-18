const map = createMap();
const verifiedLayer = L.featureGroup().addTo(map);
const nearby = L.featureGroup().addTo(map);
let banks = [];

function pin(lat, lng, text, color) {
  const label = document.createElement('span');
  label.textContent = text;
  return L.circleMarker([lat, lng], { color, fillColor: color, fillOpacity: .85, radius: 8, weight: 3 }).bindPopup(label);
}
function show({ fit = true } = {}) {
  const list = $('#list');
  list.replaceChildren();
  verifiedLayer.clearLayers();
  say(banks.length ? `${banks.length} verified blood bank${banks.length === 1 ? '' : 's'} found` : 'No verified blood banks listed yet.');
  if (!banks.length) {
    const empty = add(list, 'div', '', 'bank-empty');
    add(empty, 'div', '⌕', 'bank-empty-icon');
    add(empty, 'h3', 'No blood banks listed yet');
    add(empty, 'p', 'Verified blood bank listings will appear here when available.');
    return;
  }
  banks.forEach((b, index) => {
    const card = add(list, 'article', '', 'bank-list-card');
    card.style.setProperty('--card-index', index);
    const top = add(card, 'div', '', 'bank-card-top');
    add(top, 'span', 'VERIFIED LISTING', 'bank-verified');
    add(top, 'span', String(index + 1).padStart(2, '0'), 'bank-card-number');
    const identity = add(card, 'div', '', 'bank-card-identity');
    add(identity, 'div', '✚', 'bank-card-symbol');
    const nameBlock = add(identity, 'div', '', 'bank-card-name');
    add(nameBlock, 'h3', b.name || 'Blood bank');
    add(nameBlock, 'p', b.city || 'Location not specified');
    const address = add(card, 'p', b.address || 'Address not provided', 'bank-card-address');
    const actions = add(card, 'div', '', 'bank-card-actions');
    if (b.phone) {
      const call = add(actions, 'a', 'Call blood bank', 'bank-card-call');
      call.href = `tel:${String(b.phone).replace(/[^0-9+]/g, '')}`;
    } else {
      add(actions, 'span', 'Phone not listed', 'bank-card-no-phone');
    }
    const dir = add(actions, 'a', 'Get directions ↗', 'bank-card-directions');
    dir.href = directions(b.lat, b.lng); dir.target = '_blank'; dir.rel = 'noopener';
    pin(b.lat, b.lng, b.name || 'Blood bank', '#e11d3f').addTo(verifiedLayer);
  });
  if (fit && verifiedLayer.getLayers().length) map.fitBounds(verifiedLayer.getBounds(), { padding: [30,30], maxZoom: 13 });
}
async function findNearby(lat, lng) {
  const at = `(around:5000,${lat},${lng})`;
  const query = `[out:json][timeout:25];(nwr["amenity"="hospital"]${at};nwr["healthcare"="blood_bank"]${at};);out center 30;`;
  const servers = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  for (const url of servers) {
    try {
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`server replied ${res.status}`);
      const { elements = [] } = await res.json();
      nearby.clearLayers();
      for (const p of elements) {
        const lat = p.lat ?? p.center?.lat, lng = p.lon ?? p.center?.lon;
        if (Number.isFinite(lat) && Number.isFinite(lng))
          pin(lat, lng, `${p.tags?.name || 'Unnamed place'} (unverified)`, '#2563eb').addTo(nearby);
      }
      say(`${elements.length} nearby hospitals or health facilities shown in blue; these are not verified blood banks.`);
      return;
    } catch (e) { console.warn(url, e.message); }
  }
  say('Nearby hospital search is busy. Try again in a few minutes.');
}
$('#near').onclick = () => {
  if (!navigator.geolocation) return say('Location is not supported by this browser.');
  say('Getting your current location…');
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    const here = L.latLng(coords.latitude, coords.longitude);
    banks.sort((a,b) => here.distanceTo([a.lat,a.lng]) - here.distanceTo([b.lat,b.lng]));
    show({ fit: false }); map.setView(here, 13); findNearby(here.lat, here.lng);
  }, () => say('Allow location access to find places near you.'), { enableHighAccuracy:true, timeout:12000 });
};
(async () => {
  say('Loading verified blood banks…');
  const data = await run(Banks.verified());
  if (data) { banks = data; show(); }
})();