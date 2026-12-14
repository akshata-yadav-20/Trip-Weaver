import { ApiError } from '../utils/http.js';
import { haversineKm, roadDistanceKm, interpolateGreatCircle, formatDuration } from '../algorithms/geo.js';

const cache = new Map();
const CACHE_MS = 60 * 60 * 1000;

function cached(key) {
  const hit = cache.get(key);
  if (!hit || hit.expiresAt < Date.now()) {
    if (hit) cache.delete(key);
    return null;
  }
  return hit.value;
}

function store(key, value) {
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expiresAt: Date.now() + CACHE_MS });
  return value;
}

function fallbackRoute(from, to, reason) {
  const km = roadDistanceKm(from, to);
  const minutes = Math.round((km / 52) * 60 + 15);
  return {
    available: false,
    fallback: true,
    distanceKm: km,
    durationMin: minutes,
    durationLabel: formatDuration(minutes),
    geometry: interpolateGreatCircle(from, to, 24),
    legs: [
      {
        distanceKm: km,
        durationMin: minutes,
        summary: 'Straight-line estimate — live road routing unavailable'
      }
    ],
    source: { name: 'TripWeaver estimate', url: null, license: null },
    dataStatus: 'ESTIMATED',
    note: `Live road routing is unavailable (${reason}). A straight-line road estimate is shown instead; distance and time will differ from the real drive.`,
    fetchedAt: new Date().toISOString()
  };
}

/**
 * Fetch a driving route via OSRM (public demo server, no API key).
 * Optional ORS is used when ORS_API_KEY is configured.
 */
export async function getRoadRoute(from, to, { orsKey = null, alternatives = false, profile = 'driving' } = {}) {
  const points = [from, to].map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }));
  if (points.some((p) => !Number.isFinite(p.lat) || !Number.isFinite(p.lng))) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Valid origin and destination coordinates are required.');
  }
  const key = `${profile}:${points[0].lat.toFixed(3)},${points[0].lng.toFixed(3)}:${points[1].lat.toFixed(3)},${points[1].lng.toFixed(3)}:${alternatives}`;
  const hit = cached(key);
  if (hit) return { ...hit, cached: true };

  if (orsKey) {
    try {
      const body = {
        coordinates: [[points[0].lng, points[0].lat], [points[1].lng, points[1].lat]],
        instructions: false,
        geometry: true,
        units: 'km'
      };
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      const response = await fetch('https://api.openrouteservice.org/v2/directions/driving-car/geojson', {
        method: 'POST',
        headers: { Authorization: orsKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (response.ok) {
        const data = await response.json();
        const feature = data.features?.[0];
        if (feature) {
          const coords = feature.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
          const summary = feature.properties?.summary || {};
          const distanceKm = Math.round((summary.distance || 0) * 10) / 10;
          const durationMin = Math.round((summary.duration || 0) / 60);
          return store(key, {
            available: true,
            fallback: false,
            distanceKm,
            durationMin,
            durationLabel: formatDuration(durationMin),
            geometry: coords,
            legs: [{ distanceKm, durationMin, summary: 'Fastest driving route (OpenRouteService)' }],
            source: { name: 'OpenRouteService', url: 'https://openrouteservice.org/', license: 'OpenStreetMap contributors, ODbL' },
            dataStatus: 'LIVE_VERIFIED',
            note: 'Live road geometry from OpenRouteService. Traffic and road closures are not included.',
            fetchedAt: new Date().toISOString()
          });
        }
      }
    } catch {
      /* fall through to OSRM */
    }
  }

  try {
    const coords = `${points[0].lng},${points[0].lat};${points[1].lng},${points[1].lat}`;
    const params = new URLSearchParams({ overview: 'full', geometries: 'geojson', steps: 'false', alternatives: String(alternatives) });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    let response;
    try {
      response = await fetch(`https://router.project-osrm.org/route/v1/${profile}/${coords}?${params.toString()}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'TripWeaverIndia/1.0' },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) return fallbackRoute(from, to, `OSRM HTTP ${response.status}`);
    const data = await response.json();
    if (data.code !== 'Ok' || !data.routes?.length) return fallbackRoute(from, to, 'no drivable route returned');
    const primary = data.routes[0];
    const distanceKm = Math.round(primary.distance / 100) / 10;
    const durationMin = Math.round(primary.duration / 60);
    const result = {
      available: true,
      fallback: false,
      distanceKm,
      durationMin,
      durationLabel: formatDuration(durationMin),
      geometry: primary.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      legs: [{ distanceKm, durationMin, summary: 'Fastest driving route' }],
      alternatives: (data.routes || []).slice(1, 3).map((route) => ({
        distanceKm: Math.round(route.distance / 100) / 10,
        durationMin: Math.round(route.duration / 60)
      })),
      source: { name: 'OSRM', url: 'https://project-osrm.org/', license: 'OpenStreetMap contributors, ODbL' },
      dataStatus: 'LIVE_VERIFIED',
      note: 'Road geometry from the public OSRM demo server. Traffic, tolls and closures are not included. Verify your drive before travelling.',
      fetchedAt: new Date().toISOString()
    };
    return store(key, result);
  } catch (error) {
    return fallbackRoute(from, to, error?.name === 'AbortError' ? 'request timed out' : 'network error');
  }
}

export { haversineKm };
