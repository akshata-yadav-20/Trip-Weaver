import { ApiError } from '../utils/http.js';

const cache = new Map();
const CACHE_MS = 6 * 60 * 60 * 1000;

function cached(key) {
  const hit = cache.get(key);
  if (!hit || hit.expiresAt < Date.now()) {
    if (hit) cache.delete(key);
    return null;
  }
  return hit.value;
}

function store(key, value) {
  if (cache.size > 150) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expiresAt: Date.now() + CACHE_MS });
  return value;
}

const GROUP_TAGS = {
  attraction: 'tourism=attraction',
  museum: 'tourism=museum',
  viewpoint: 'tourism=viewpoint',
  artwork: 'tourism=artwork',
  hotel: 'tourism=hotel',
  guesthouse: 'tourism=guest_house',
  restaurant: 'amenity=restaurant',
  cafe: 'amenity=cafe',
  market: 'amenity=marketplace',
  hospital: 'amenity=hospital',
  police: 'amenity=police'
};

function elementToPlace(element, group) {
  const tags = element.tags || {};
  const name = tags.name || tags['name:en'];
  if (!name) return null;
  return {
    id: `${element.type}/${element.id}`,
    name,
    group,
    lat: element.lat ?? element.center?.lat,
    lng: element.lon ?? element.center?.lon,
    tags: {
      tourism: tags.tourism || null,
      amenity: tags.amenity || null,
      cuisine: tags.cuisine || null,
      openingHours: tags.opening_hours || null,
      website: tags.website || tags['contact:website'] || null,
      phone: tags.phone || tags['contact:phone'] || null,
      wheelchair: tags.wheelchair || null
    },
    osmUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`
  };
}

/**
 * Query nearby points of interest from the public Overpass API.
 * Live OSM results, cached for six hours. Never presented as verified opening hours.
 */
export async function getNearbyPlaces({ lat, lng, radius = 1500, groups = ['attraction', 'museum', 'restaurant', 'cafe'], limit = 30 } = {}) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Valid coordinates are required to find nearby places.');
  }
  const safeRadius = Math.min(5000, Math.max(200, Number(radius) || 1500));
  const safeGroups = groups.filter((group) => GROUP_TAGS[group]).slice(0, 6);
  if (!safeGroups.length) throw new ApiError(400, 'VALIDATION_ERROR', 'No supported place groups were requested.');
  const key = `${latitude.toFixed(3)},${longitude.toFixed(3)},${safeRadius},${safeGroups.join(',')}`;
  const hit = cached(key);
  if (hit) return { ...hit, cached: true };

  const statements = safeGroups.map((group) => {
    const filter = GROUP_TAGS[group];
    const [keyName, value] = filter.split('=');
    const nodeKind = group === 'restaurant' || group === 'cafe' || group === 'market' || group === 'hospital' || group === 'police' ? 'node' : 'nwr';
    return `${nodeKind}(around:${safeRadius},${latitude},${longitude})["${keyName}"="${value}"];`;
  });
  const query = `[out:json][timeout:20];(${statements.join('')});out center tags ${Math.min(60, Number(limit) * 2)};`;
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter'
  ];
  let data;
  let lastStatus = null;
  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'TripWeaverIndia/1.0 (travel planner; hello@tripweaver.example)'
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal
      });
      lastStatus = response.status;
      if (!response.ok) continue;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('json')) continue;
      const parsed = await response.json();
      if (parsed?.elements) {
        data = parsed;
        break;
      }
    } catch {
      lastStatus = 'network';
    } finally {
      clearTimeout(timer);
    }
  }
  if (!data) {
    throw new ApiError(503, 'OVERPASS_UNAVAILABLE', 'OpenStreetMap places are temporarily unavailable. Please try again in a minute.');
  }

  const places = (data.elements || [])
    .map((element) => {
      const tags = element.tags || {};
      let group = 'attraction';
      for (const candidate of safeGroups) {
        const [keyName, value] = GROUP_TAGS[candidate].split('=');
        if (tags[keyName] === value) {
          group = candidate;
          break;
        }
      }
      return elementToPlace(element, group);
    })
    .filter(Boolean)
    .filter((place, index, list) => list.findIndex((p) => p.name.toLowerCase() === place.name.toLowerCase()) === index)
    .slice(0, Math.max(1, Number(limit) || 30));

  const result = {
    center: { lat: latitude, lng: longitude },
    radiusMeters: safeRadius,
    groups: safeGroups,
    places,
    count: places.length,
    source: {
      name: 'OpenStreetMap via Overpass API',
      url: 'https://www.openstreetmap.org/',
      license: 'OpenStreetMap contributors, ODbL',
      attribution: '© OpenStreetMap contributors'
    },
    dataStatus: 'LIVE_VERIFIED',
    caveat: 'Community-maintained map data. Names and locations can be stale; opening hours and accessibility are not verified.',
    fetchedAt: new Date().toISOString()
  };
  return store(key, result);
}
