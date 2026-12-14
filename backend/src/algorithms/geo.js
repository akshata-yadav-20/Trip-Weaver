const EARTH_RADIUS_KM = 6371.0088;

export function haversineKm(a, b) {
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Road distance approximation for Indian intercity routes. */
export function roadDistanceKm(a, b, factor = 1.23) {
  return Math.round(haversineKm(a, b) * factor);
}

/** Great-circle intermediate points for map previews (not a real flight path). */
export function interpolateGreatCircle(a, b, steps = 24) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    points.push({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });
  }
  return points;
}

export function formatDuration(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const rest = mins % 60;
  if (days) return `${days}d ${hours}h ${rest ? `${rest}m` : ''}`.trim();
  if (hours) return `${hours}h ${rest ? `${rest}m` : ''}`.trim();
  return `${rest}m`;
}
