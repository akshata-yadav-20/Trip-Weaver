import { setTimeout as delay } from 'node:timers/promises';
import { config } from '../config.js';
import { serviceUnavailable } from '../errors.js';
import { TtlCache } from './route-cache.js';

/**
 * Place search through Photon (OpenStreetMap based).
 *
 * Data: © OpenStreetMap contributors, ODbL 1.0. Photon software: Apache-2.0.
 * The public instance is fair use with no SLA, so calls are throttled,
 * cached for a day and restricted to India.
 */
const INDIA_BBOX = '68.1,6.5,97.5,35.8';
const EXCLUDED_TYPES = new Set([
  'house',
  'street',
  'road',
  'postcode',
  'railway',
  'station',
  'halt',
  'bus_stop',
  'aerodrome',
  'airport',
  'terminal',
  'hotel',
  'restaurant',
  'cafe',
  'shop',
  'building',
  'apartment'
]);
const cache = new TtlCache({ ttlMs: 24 * 60 * 60 * 1000, maxEntries: 1000, name: 'photon' });

let queue = Promise.resolve();
let lastCallAt = 0;

function schedule(task) {
  const run = queue.then(async () => {
    const wait = lastCallAt + config.routing.minIntervalMs - Date.now();
    if (wait > 0) await delay(wait);
    lastCallAt = Date.now();
    return task();
  });
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toPlace(feature) {
  const props = feature?.properties || {};
  const coordinates = feature?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;

  const [lon, lat] = coordinates.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < 6 || lat > 36 || lon < 68 || lon > 98) return null;

  const countryCode = cleanText(props.countrycode).toUpperCase();
  if (countryCode && countryCode !== 'IN') return null;

  const name = cleanText(props.name) || cleanText(props.street) || cleanText(props.city);
  if (!name) return null;

  const type = cleanText(props.type) || cleanText(props.osm_value) || 'place';
  if (EXCLUDED_TYPES.has(type)) return null;

  const state = cleanText(props.state);
  const district = cleanText(props.district) || cleanText(props.county);
  const region = state || district || 'India';
  const label = name === region ? name : `${name}, ${region}`;

  return {
    id: `${cleanText(props.osm_type)}/${cleanText(props.osm_id)}` || `${lat},${lon}`,
    name,
    label,
    state,
    district,
    country: cleanText(props.country) || 'India',
    type,
    lat,
    lon
  };
}

async function requestPlaces(query, limit) {
  const url = new URL('api/', `${config.routing.photonUrl}/`);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(Math.min(10, Math.max(1, limit * 2))));
  url.searchParams.set('lang', 'en');
  url.searchParams.set('bbox', INDIA_BBOX);

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'TripWeaver/1.0 (route planner)' },
      signal: AbortSignal.timeout(config.routing.timeoutMs)
    });
  } catch {
    throw serviceUnavailable(
      'Place search is unavailable right now. Please try again in a moment.',
      'PLACE_SEARCH_UNAVAILABLE'
    );
  }

  if (!response.ok) {
    throw serviceUnavailable(
      'Place search is unavailable right now. Please try again in a moment.',
      'PLACE_SEARCH_UNAVAILABLE'
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw serviceUnavailable(
      'Place search returned an unreadable response. Please try again.',
      'PLACE_SEARCH_UNAVAILABLE'
    );
  }

  const seen = new Set();
  const places = [];
  for (const feature of payload?.features || []) {
    const place = toPlace(feature);
    if (!place) continue;
    const key = `${place.name.toLowerCase()}|${place.lat.toFixed(2)}|${place.lon.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push(place);
    if (places.length >= limit) break;
  }
  return places;
}

export async function searchPlaces(query, limit = 6) {
  const normalized = String(query || '').trim().replace(/\s+/g, ' ');
  if (normalized.length < 2) return [];
  const key = `${normalized.toLowerCase()}|${limit}`;
  return cache.getOrLoad(key, () => schedule(() => requestPlaces(normalized, limit)));
}

export function clearPlaceCache() {
  cache.clear();
}
