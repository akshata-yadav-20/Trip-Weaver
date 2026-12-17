import { setTimeout as delay } from 'node:timers/promises';
import { config } from '../config.js';
import { serviceUnavailable } from '../errors.js';
import { TtlCache } from './route-cache.js';

/**
 * Road routing through OSRM.
 *
 * Data: © OpenStreetMap contributors, ODbL 1.0. OSRM software: BSD-2-Clause.
 * The public demo server is for testing with no SLA, so every response is
 * cached for a week, calls are serialised and spaced out, and failures
 * surface as a clear "unavailable" error instead of invented distances.
 */
const cache = new TtlCache({
  ttlMs: 7 * 24 * 60 * 60 * 1000,
  maxEntries: 3000,
  name: 'osrm'
});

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

function unavailable() {
  return serviceUnavailable(
    'Road routing is unavailable right now. Please try again in a moment.',
    'ROAD_ROUTING_UNAVAILABLE'
  );
}

async function requestJson(pathname) {
  const url = new URL(pathname, `${config.routing.osrmUrl}/`);
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'TripWeaver/1.0 (route planner)' },
      signal: AbortSignal.timeout(config.routing.timeoutMs)
    });
  } catch {
    throw unavailable();
  }
  if (!response.ok) throw unavailable();

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw unavailable();
  }
  if (payload?.code !== 'Ok') throw unavailable();
  return payload;
}

const coordKey = (point) => `${point.lat.toFixed(3)},${point.lon.toFixed(3)}`;

/**
 * One OSRM table call for a set of points.
 * Returns distances in km and durations in minutes indexed like the input.
 */
export async function driveTable(points) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error('driveTable needs at least two points.');
  }
  if (points.length > 12) {
    throw new Error('driveTable supports at most 12 points.');
  }
  const key = `table:${points.map(coordKey).join(';')}`;
  return cache.getOrLoad(key, () =>
    schedule(async () => {
      const coords = points.map((point) => `${point.lon},${point.lat}`).join(';');
      const payload = await requestJson(
        `table/v1/driving/${coords}?annotations=duration,distance`
      );
      const durations = payload.durations || [];
      const distances = payload.distances || [];
      const durationsMin = durations.map((row) =>
        (row || []).map((seconds) => (seconds === null ? null : seconds / 60))
      );
      const distancesKm = distances.map((row) =>
        (row || []).map((meters) => (meters === null ? null : meters / 1000))
      );
      return { durationsMin, distancesKm };
    })
  );
}

/**
 * A single driving route with geometry for the map.
 * Returns km, minutes and geometry as [lat, lon] pairs.
 */
export async function driveRoute(from, to) {
  const key = `route:${coordKey(from)};${coordKey(to)}`;
  return cache.getOrLoad(key, () =>
    schedule(async () => {
      const payload = await requestJson(
        `route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}` +
          '?overview=simplified&geometries=geojson&steps=false'
      );
      const route = payload.routes?.[0];
      if (!route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
        throw unavailable();
      }
      const geometry = (route.geometry?.coordinates || [])
        .map(([lon, lat]) => [lat, lon])
        .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
      return {
        distanceKm: route.distance / 1000,
        durationMin: route.duration / 60,
        geometry
      };
    })
  );
}

export function clearOsrmCache() {
  cache.clear();
}
