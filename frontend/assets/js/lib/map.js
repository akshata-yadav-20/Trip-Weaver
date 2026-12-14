/* TripWeaver India — Leaflet helpers
 * OSM tiles only; every map shows attribution. Maps never imply booking inventory.
 */

const MODE_COLORS = {
  train: '#0f766e',
  flight: '#d96830',
  bus: '#b98a37',
  cab: '#6d4ac4',
  car: '#6d4ac4',
  self_drive: '#6d4ac4',
  ferry: '#2b7a9b',
  walk: '#6a7a80',
  metro: '#2d5b9e'
};

let maps = new Set();

export function hasLeaflet() {
  return Boolean(window.L && window.L.map);
}

export function createMap(element, { center = [22.8, 79.2], zoom = 5, minZoom = 3, scrollWheelZoom = false, interactive = true, className = '' } = {}) {
  if (!element || !hasLeaflet()) return null;
  if (element._twMap) {
    try { element._twMap.remove(); } catch { /* ignore */ }
    element._twMap = null;
  }
  if (className) element.classList.add(className);
  const map = window.L.map(element, {
    center,
    zoom,
    minZoom,
    scrollWheelZoom,
    zoomControl: interactive,
    dragging: interactive,
    tap: true,
    attributionControl: true
  });
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  }).addTo(map);
  element._twMap = map;
  maps.add(map);
  setTimeout(() => map.invalidateSize(), 60);
  return map;
}

export function destroyMap(element) {
  if (element?._twMap) {
    try { element._twMap.remove(); } catch { /* ignore */ }
    maps.delete(element._twMap);
    element._twMap = null;
  }
}

export function destroyAllMaps() {
  for (const map of maps) {
    try { map.remove(); } catch { /* ignore */ }
  }
  maps.clear();
  document.querySelectorAll('[data-map-instance]').forEach((el) => { el._twMap = null; });
}

export function destinationIcon(kind = 'destination') {
  const color = kind === 'hidden' ? '#d96830' : kind === 'city' ? '#0b1d2a' : '#0f766e';
  return window.L.divIcon({
    className: 'tw-marker',
    html: `<span style="display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 10px rgba(11,29,42,.35)"><span style="width:6px;height:6px;border-radius:50%;background:#fff"></span></span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14]
  });
}

export function addDestinationMarker(map, destination, { onClick = null } = {}) {
  if (!map || !destination || !Number.isFinite(Number(destination.lat)) || !Number.isFinite(Number(destination.lng))) return null;
  const marker = window.L.marker([destination.lat, destination.lng], { icon: destinationIcon(destination.hidden ? 'hidden' : 'destination'), title: destination.name });
  const href = destination.href || `#/destination/${destination.id}`;
  marker.bindPopup(`
    <b>${escapePopup(destination.name)}</b>
    ${destination.stateName ? `<div style="color:#6a7a80;font-size:.72rem">${escapePopup(destination.stateName)}</div>` : ''}
    ${destination.tagline ? `<div style="margin-top:4px;max-width:220px">${escapePopup(destination.tagline)}</div>` : ''}
    ${destination.href ? `<a href="${href}" style="display:inline-block;margin-top:6px;color:#0f766e;font-weight:700">View guide →</a>` : ''}
  `);
  marker.addTo(map);
  if (onClick) marker.on('click', () => onClick(destination));
  return marker;
}

function escapePopup(text) {
  return String(text ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

export function addDestinationMarkers(map, destinations, options = {}) {
  const points = [];
  if (!map) return points;
  for (const destination of destinations) {
    if (!Number.isFinite(Number(destination.lat)) || !Number.isFinite(Number(destination.lng))) continue;
    addDestinationMarker(map, destination, options);
    points.push([destination.lat, destination.lng]);
  }
  fitPoints(map, points, { maxZoom: 9, padding: [36, 36] });
  return points;
}

export function fitPoints(map, points, { maxZoom = 11, padding = [30, 30] } = {}) {
  if (!map || !points?.length) return;
  if (points.length === 1) {
    map.setView(points[0], Math.min(maxZoom, 11));
    return;
  }
  map.fitBounds(window.L.latLngBounds(points), { padding, maxZoom });
}

export function drawRouteOption(map, geometry, { fit = true, showStops = true } = {}) {
  if (!map || !geometry) return;
  const layers = [];
  const points = [];
  for (const segment of geometry.segments || []) {
    const coords = (segment.points || [])
      .map((point) => [Number(point.lat), Number(point.lng)])
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    if (coords.length < 2) continue;
    const line = window.L.polyline(coords, {
      color: MODE_COLORS[segment.mode] || '#0f766e',
      weight: 5,
      opacity: 0.92,
      lineCap: 'round',
      dashArray: segment.dataStatus === 'DEMO' ? '1 0' : null,
      className: 'tw-route-line'
    }).addTo(map);
    line.bindTooltip(segment.modeLabel || segment.mode || 'Route', { sticky: true });
    layers.push(line);
    points.push(...coords);
  }
  if (showStops) {
    for (const stop of geometry.stops || []) {
      if (!Number.isFinite(Number(stop.lat)) || !Number.isFinite(Number(stop.lng))) continue;
      const marker = window.L.circleMarker([stop.lat, stop.lng], {
        radius: 6,
        color: '#fff',
        weight: 2,
        fillColor: '#0b1d2a',
        fillOpacity: 1
      }).addTo(map);
      marker.bindTooltip(stop.name, { permanent: false });
      layers.push(marker);
    }
  }
  if (fit && points.length) fitPoints(map, points, { maxZoom: 10, padding: [40, 40] });
  return { layers, points };
}

export function drawRoadGeometry(map, geometry, { fit = true } = {}) {
  if (!map || !geometry?.length) return null;
  const coords = geometry
    .map((point) => [Number(point.lat ?? point[0]), Number(point.lng ?? point[1])])
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
  if (coords.length < 2) return null;
  const line = window.L.polyline(coords, { color: '#d96830', weight: 5, opacity: 0.9, lineCap: 'round' }).addTo(map);
  if (fit) fitPoints(map, coords, { maxZoom: 10, padding: [40, 40] });
  return line;
}

export function addCircle(map, lat, lng, { radius = 1200, color = '#0f766e' } = {}) {
  if (!map) return null;
  return window.L.circle([lat, lng], { radius, color, fillColor: color, fillOpacity: 0.12, weight: 2 }).addTo(map);
}

export function mapFallbackText(element, message = 'The map needs Leaflet and an internet connection. Destination details are still available below.') {
  if (!element) return;
  const fallback = document.createElement('div');
  fallback.className = 'map-fallback';
  fallback.textContent = message;
  element.appendChild(fallback);
}
