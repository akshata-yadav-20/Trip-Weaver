import { readFileSync } from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { haversineKm } from './geo.js';

/**
 * Offline transport hub lookups over bundled open datasets:
 * - airports: OpenFlights (ODbL 1.0)
 * - air routes: OpenFlights routes.dat (ODbL 1.0), an archived snapshot
 * - railway stations: Indian Railway Data by prasenjit-27 (MIT)
 * - bus hubs: OSMNames / OpenStreetMap (ODbL 1.0)
 */
const DATASETS = Object.freeze({
  airport: { file: 'airports-in.json', label: 'Airport' },
  rail: { file: 'rail-stations-in.json', label: 'Railway station' },
  bus: { file: 'bus-stations-in.json', label: 'Bus hub' }
});

const loaded = new Map();
let airRoutes = null;

function readData(file) {
  try {
    return JSON.parse(readFileSync(path.join(config.serverDir, 'data', file), 'utf8'));
  } catch {
    return [];
  }
}

function load(kind) {
  if (loaded.has(kind)) return loaded.get(kind);
  const definition = DATASETS[kind];
  const hubs = definition ? readData(definition.file) : [];
  loaded.set(kind, hubs);
  return hubs;
}

export function hubLabel(kind) {
  return DATASETS[kind]?.label || kind;
}

export function hubCounts() {
  return Object.fromEntries(Object.keys(DATASETS).map((kind) => [kind, load(kind).length]));
}

export function nearestHubs(kind, lat, lon, { limit = 3, maxKm = Infinity } = {}) {
  const hubs = load(kind);
  const scored = [];
  for (const hub of hubs) {
    const distanceKm = haversineKm(lat, lon, hub.lat, hub.lon);
    if (distanceKm > maxKm) continue;
    scored.push({ ...hub, kind, distanceKm });
  }
  scored.sort((a, b) => a.distanceKm - b.distanceKm);
  return scored.slice(0, Math.max(0, limit));
}

export function findAirportByIata(iata) {
  const code = String(iata || '').toUpperCase();
  if (!code) return null;
  return load('airport').find((airport) => airport.iata === code) || null;
}

export function hasArchivedAirRoute(iataA, iataB) {
  const a = String(iataA || '').toUpperCase();
  const b = String(iataB || '').toUpperCase();
  if (!a || !b || a === b) return false;
  if (!airRoutes) airRoutes = new Set(readData('air-routes-in.json'));
  return airRoutes.has([a, b].sort().join('|'));
}
