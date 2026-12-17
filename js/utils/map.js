function createMap() {
  const map = L.map('map').setView([20.6, 79], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
  return map;
}

// Opens Google Maps with directions to this exact spot (the user picks where to start from there)
const directions = (lat, lng) =>
  `https://www.google.com/maps/dir/?api=1&destination=${`${lat},${lng}`}&travelmode=driving`;

// A map pin that shows text (a blood group) instead of a plain dot.
// state: 'ok' (available, red), 'no' (unavailable, grey), 'none' (not reported, light grey)
function bloodPin(lat, lng, text, state = 'ok') {
  const icon = L.divIcon({
    className: 'pin-wrap',
    html: `<div class="pin pin-${state}"><span></span></div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 42],
    popupAnchor: [0, -38]
  });
  const marker = L.marker([lat, lng], { icon, riseOnHover: true });
  marker.on('add', () => { marker.getElement().querySelector('span').textContent = text; });
  return marker;
}
