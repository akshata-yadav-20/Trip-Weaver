import { apiFetch } from './api.js';

const PLACES_LIMIT = 8;

let localPlacesPromise = null;

/** Full India city/town index (name, state, coordinates), loaded once. */
export function loadLocalPlaces() {
  if (!localPlacesPromise) {
    localPlacesPromise = fetch('/data/india-places.json')
      .then((response) => (response.ok ? response.json() : []))
      .catch(() => []);
  }
  return localPlacesPromise;
}

/** Place autocomplete, proxied by our server to Photon (India only). */
export async function searchPlaces(query, signal) {
  const params = new URLSearchParams({
    q: String(query || '').trim(),
    limit: String(PLACES_LIMIT)
  });
  const payload = await apiFetch(`/api/route-planner/places?${params}`, { signal });
  return payload?.places || [];
}

/** Multi-modal plan for two selected places. */
export async function planRoute({ from, to, date, travellers }) {
  if (!from || !to) throw new Error('Choose both places first.');
  const params = new URLSearchParams({
    fromLat: String(from.lat),
    fromLon: String(from.lon),
    fromLabel: from.label,
    toLat: String(to.lat),
    toLon: String(to.lon),
    toLabel: to.label,
    date,
    travellers: String(travellers)
  });
  const payload = await apiFetch(`/api/route-planner/plan?${params}`);
  if (!payload?.plan) throw new Error('The server did not return a route plan.');
  return payload.plan;
}

/** Road geometry for one cab leg, used by the map. */
export async function fetchDriveGeometry(from, to) {
  const params = new URLSearchParams({
    fromLat: String(from.lat),
    fromLon: String(from.lon),
    toLat: String(to.lat),
    toLon: String(to.lon)
  });
  const payload = await apiFetch(`/api/route-planner/drive?${params}`);
  return payload?.route || null;
}

export function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (!hours) return `${mins}m`;
  if (!mins) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
});

export function formatFare(amount) {
  return inr.format(Number(amount) || 0);
}

export function formatFareRange(low, high) {
  const lo = Number(low) || 0;
  const hi = Number(high) || 0;
  if (hi <= lo) return formatFare(lo);
  return `${formatFare(lo)} – ${formatFare(hi)}`;
}

export function changesLabel(changes) {
  const count = Math.max(0, Math.round(Number(changes) || 0));
  if (count === 0) return 'Direct';
  return `${count} ${count === 1 ? 'change' : 'changes'}`;
}

export function modeLabel(mode) {
  const value = String(mode || '');
  return value.charAt(0).toUpperCase() + value.slice(1);
}
