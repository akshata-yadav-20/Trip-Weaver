/**
 * Rebuilds the bundled transport hub datasets in server/data/.
 *
 * Sources:
 * - Airports and airline route pairs: OpenFlights (ODbL 1.0)
 *   https://openflights.org/data.html
 * - Railway stations: Indian Railway Data by prasenjit-27 (MIT)
 *   https://github.com/prasenjit-27/Indian-Railway-Data
 * - Bus hubs: OpenStreetMap (ODbL 1.0), collected through Photon tile queries,
 *   or from a full Geofabrik India OSM extract when one is available.
 *   https://download.geofabrik.de/asia/india-latest.osm.pbf
 *
 * Usage:
 *   node server/scripts/build-transport-data.js
 *   node server/scripts/build-transport-data.js --pbf path/to/india-latest.osm.pbf
 *
 * The PBF option needs osm-pbf-parser (a build-time tool only):
 *   npm install --no-save osm-pbf-parser
 *
 * This script is a build-time tool. The running server only reads the JSON
 * snapshots and never calls these services.
 */
import { createReadStream, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '..', 'data');
const OPENFLIGHTS_BASE = 'https://raw.githubusercontent.com/jpatokal/openflights/master/data';
const RAIL_STATIONS_URL =
  'https://raw.githubusercontent.com/prasenjit-27/Indian-Railway-Data/main/stations.json';

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields;
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'TripWeaver/1.0 (transport data build)' },
    signal: AbortSignal.timeout(120_000)
  });
  if (!response.ok) throw new Error(`Could not download ${url}: HTTP ${response.status}`);
  return response.text();
}

function isInIndia(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= 6 && lat <= 36 && lon >= 68 && lon <= 98;
}

function writeJson(name, value) {
  writeFileSync(path.join(outDir, name), `${JSON.stringify(value)}\n`);
  console.log(`[data] ${name}: ${value.length} records`);
}

function cleanCode(value) {
  return value && value !== '\\N' ? value.trim() : '';
}

async function buildAirports() {
  const text = await fetchText(`${OPENFLIGHTS_BASE}/airports.dat`);
  const airports = text
    .trim()
    .split(/\r?\n/)
    .map(parseCsvLine)
    .filter((fields) => fields[3] === 'India')
    .map((fields) => ({
      id: Number(fields[0]),
      name: fields[1],
      city: fields[2],
      iata: cleanCode(fields[4]),
      icao: cleanCode(fields[5]),
      lat: Number(fields[6]),
      lon: Number(fields[7]),
      type: fields[12] || 'airport'
    }))
    .filter((airport) => airport.name && isInIndia(airport.lat, airport.lon))
    .sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));

  const iataSet = new Set(airports.map((airport) => airport.iata).filter(Boolean));
  const routesText = await fetchText(`${OPENFLIGHTS_BASE}/routes.dat`);
  const pairs = new Set();
  for (const line of routesText.trim().split(/\r?\n/)) {
    const fields = parseCsvLine(line);
    const source = cleanCode(fields[2]);
    const destination = cleanCode(fields[4]);
    const stops = Number(fields[7]);
    if (!iataSet.has(source) || !iataSet.has(destination) || source === destination) continue;
    if (Number.isFinite(stops) && stops > 0) continue;
    pairs.add([source, destination].sort().join('|'));
  }

  writeJson('airports-in.json', airports);
  writeJson('air-routes-in.json', [...pairs].sort());
}

async function buildRailStations() {
  const text = await fetchText(RAIL_STATIONS_URL);
  const raw = JSON.parse(text);
  const seen = new Set();
  const stations = [];
  for (const station of raw) {
    const lat = Number(station?.coordinates?.latitude);
    const lon = Number(station?.coordinates?.longitude);
    const name = String(station?.name || '').trim();
    if (!name || !isInIndia(lat, lon)) continue;
    const key = `${name.toLowerCase()}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    stations.push({
      code: String(station?.code || '').trim(),
      name,
      state: String(station?.state || '').trim(),
      lat,
      lon
    });
  }
  stations.sort((a, b) => a.name.localeCompare(b.name));
  writeJson('rail-stations-in.json', stations);
}

async function buildBusHubs() {
  const photonBase = (process.env.PHOTON_URL || 'https://photon.komoot.io').replace(/\/+$/, '');
  const step = 3;
  const tiles = [];
  for (let lat = 6; lat < 36; lat += step) {
    for (let lon = 68; lon < 98; lon += step) {
      tiles.push([lon, lat, Math.min(98, lon + step), Math.min(36, lat + step)]);
    }
  }

  const seen = new Set();
  const bus = [];
  for (const [index, bbox] of tiles.entries()) {
    const url = new URL('api/', `${photonBase}/`);
    url.searchParams.set('q', 'bus');
    url.searchParams.set('osm_tag', 'amenity:bus_station');
    url.searchParams.set('bbox', bbox.join(','));
    url.searchParams.set('limit', '50');
    url.searchParams.set('lang', 'en');

    const response = await fetch(url, {
      headers: { 'User-Agent': 'TripWeaver/1.0 (transport data build)' },
      signal: AbortSignal.timeout(30_000)
    });
    if (response.ok) {
      const payload = await response.json();
      for (const feature of payload.features || []) {
        const props = feature.properties || {};
        if (props.countrycode && props.countrycode !== 'IN') continue;
        const [lon, lat] = feature.geometry?.coordinates || [];
        if (!isInIndia(Number(lat), Number(lon))) continue;
        const name = String(props.name || '').trim();
        if (!name) continue;
        const key = `${name.toLowerCase()}|${Number(lat).toFixed(2)}|${Number(lon).toFixed(2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        bus.push({
          name,
          city: String(props.city || '').trim(),
          state: String(props.state || '').trim(),
          lat: Number(lat),
          lon: Number(lon)
        });
      }
    }
    if ((index + 1) % 20 === 0) {
      console.log(`[data] Photon bus tiles ${index + 1}/${tiles.length}: ${bus.length} hubs`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  bus.sort((a, b) => a.state.localeCompare(b.state) || a.name.localeCompare(b.name));
  writeJson('bus-stations-in.json', bus);
}

async function importOsmPbf(filePath) {
  let parseOSM;
  try {
    ({ default: parseOSM } = await import('osm-pbf-parser'));
  } catch {
    throw new Error(
      'osm-pbf-parser is not installed. Run: npm install --no-save osm-pbf-parser'
    );
  }

  const seen = new Set();
  const bus = [];
  let scanned = 0;
  const stream = createReadStream(filePath).pipe(parseOSM());
  for await (const items of stream) {
    for (const item of items) {
      scanned += 1;
      if (item.type !== 'node') continue;
      const tags = item.tags || {};
      if (tags.amenity !== 'bus_station') continue;
      const lat = Number(item.lat);
      const lon = Number(item.lon);
      if (!isInIndia(lat, lon)) continue;
      const name = tags.name || tags['name:en'] || tags.official_name;
      if (!name) continue;
      const key = `${name.toLowerCase()}|${lat.toFixed(2)}|${lon.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      bus.push({
        name,
        city: tags['addr:city'] || '',
        state: tags['addr:state'] || '',
        lat,
        lon
      });
    }
  }
  bus.sort((a, b) => a.name.localeCompare(b.name));
  writeJson('bus-stations-in.json', bus);
  console.log(`[data] scanned ${scanned} OSM elements for bus stations`);
}

mkdirSync(outDir, { recursive: true });
await buildAirports();
await buildRailStations();

const pbfFlag = process.argv.indexOf('--pbf');
if (pbfFlag !== -1 && process.argv[pbfFlag + 1]) {
  await importOsmPbf(process.argv[pbfFlag + 1]);
} else if (process.argv.includes('--bus-hubs')) {
  await buildBusHubs();
} else {
  console.log(
    '[data] Skipped bus hubs (pass --bus-hubs for the quick OSM build, or --pbf <india-latest.osm.pbf> for the full extract).'
  );
}
