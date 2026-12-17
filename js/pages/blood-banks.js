const map = createMap();
const verifiedLayer = L.featureGroup().addTo(map);
const nearby = L.featureGroup().addTo(map);
let banks = [];

function pin(lat, lng, text, color) {
  const label = document.createElement('span');
  label.textContent = text;
  return L.circleMarker([lat, lng], { color }).bindPopup(label);
}
function show({ fit = true } = {}) {
  $('#list').replaceChildren();
  verifiedLayer.clearLayers();
  say(banks.length ? `${banks.length} verified blood bank(s) listed.` : 'No verified blood banks listed yet.');
  for (const b of banks) {
    const card = add($('#list'), 'article', '', 'bank');
    add(card, 'h3', b.name);
    add(card, 'p', `${b.address}, ${b.city}`);
    const call = add(card, 'a', `Call ${b.phone}`); call.href = `tel:${String(b.phone).replace(/[^0-9+]/g, '')}`;
    add(card, 'span', ' · ');
    const dir = add(card, 'a', 'Get directions'); dir.href = directions(b.lat, b.lng); dir.target = '_blank'; dir.rel = 'noopener';
    pin(b.lat, b.lng, b.name, '#e11d3f').addTo(verifiedLayer);
  }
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