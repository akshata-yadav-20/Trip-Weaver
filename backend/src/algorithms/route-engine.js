import { CITIES, CITY_BY_ID } from '../data/cities.js';
import { RAIL_CORRIDORS, BOOKING_PARTNERS, TRANSPORT_PROVIDERS } from '../data/content.js';
import { haversineKm, roadDistanceKm, interpolateGreatCircle, formatDuration } from './geo.js';
import { rankJourneys, sortJourneys, PRIORITIES } from './scoring.js';
import { evaluateConnection, transferBuffer } from './transfer.js';
import { buildGraph, dijkstra, yenKShortestPaths } from './graph.js';

const RAIL_PAIRS = new Set();
for (const [a, b] of RAIL_CORRIDORS) {
  if (!CITY_BY_ID[a] || !CITY_BY_ID[b]) continue;
  RAIL_PAIRS.add(`${a}|${b}`);
  RAIL_PAIRS.add(`${b}|${a}`);
}

const PARTNER_BY_MODE = { flight: 'makemytrip-flights', train: 'irctc', bus: 'redbus', cab: 'ola', 'self-drive': 'google-maps' };
const MODE_LABELS = { flight: 'Flight', train: 'Train', bus: 'Bus', cab: 'Cab', 'self-drive': 'Self-drive' };
const TRANSPORT_AFTER = { flight: 'airport', train: 'railway station', bus: 'bus terminal', cab: 'city', 'self-drive': 'city' };

const serviceCache = new Map();

function seeded(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function seedFor(from, to) {
  return [...`${from}:${to}`].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
}

function timeLabel(minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function addDaysIso(dateStr, dayOffset) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + dayOffset)).toISOString().slice(0, 10);
}

function isoAt(dateStr, minutesFromMidnight) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const base = Date.UTC(y, m - 1, d, 0, 0, 0) - 0; // minutes are local IST; convert below
  const localMidnightUtc = Date.UTC(y, m - 1, d) - 330 * 60 * 1000; // 00:00 IST in UTC
  return new Date(localMidnightUtc + minutesFromMidnight * 60 * 1000).toISOString();
}

function makeLeg(mode, fromCity, toCity, classLabel, operator, departMin, durationMin, fare, distanceKm, dataStatus, extra = {}) {
  const partner = BOOKING_PARTNERS.find((p) => p.id === PARTNER_BY_MODE[mode]);
  const provider = TRANSPORT_PROVIDERS.find((p) => p.mode === mode);
  return {
    mode,
    modeLabel: MODE_LABELS[mode],
    operator,
    class: classLabel,
    from: fromCity.id,
    fromName: `${fromCity.name}${extra.fromTerminal ? ` · ${extra.fromTerminal}` : ''}`,
    to: toCity.id,
    toName: `${toCity.name}${extra.toTerminal ? ` · ${extra.toTerminal}` : ''}`,
    departMin,
    durationMin,
    arriveMin: departMin + durationMin,
    departureTime: timeLabel(departMin),
    arrivalTime: timeLabel(departMin + durationMin),
    fare,
    currency: 'INR',
    distanceKm,
    dataStatus,
    fareStatus: 'ESTIMATED',
    availability: 'NOT_LIVE',
    comfort: extra.comfort ?? 5,
    provider: provider ? { id: provider.id, name: provider.name, website: provider.website } : null,
    bookingPartnerId: partner?.id || null,
    note: extra.note || null
  };
}

function flightAllowed(a, b, distance) {
  if (!a.airport || !b.airport || distance < 250 || distance > 2600) return false;
  if (!a.hub && !b.hub) return false;
  if (a.regionalAirport && !b.hub) return false;
  if (b.regionalAirport && !a.hub) return false;
  return true;
}

/** Generate the schedule templates for one directed city pair. Cached by pair. */
function servicesForPair(fromId, toId) {
  const cacheKey = `${fromId}|${toId}`;
  if (serviceCache.has(cacheKey)) return serviceCache.get(cacheKey);
  const a = CITY_BY_ID[fromId];
  const b = CITY_BY_ID[toId];
  if (!a || !b || fromId === toId) return [];
  const seed = seedFor(fromId, toId);
  const jitter = (n) => Math.round((seeded(seed + n) - 0.5) * 40);
  const airKm = Math.round(haversineKm(a, b) * 1.06);
  const roadKm = roadDistanceKm(a, b);
  const services = [];

  if (flightAllowed(a, b, airKm)) {
    const duration = Math.round(35 + (airKm / 690) * 60 + seeded(seed + 3) * 15);
    const baseFare = 1750 + airKm * 2.45;
    const deps = [Math.round(380 + jitter(1)), Math.round(1090 + jitter(2))].filter((m) => m > 0 && m < 1300);
    deps.forEach((dep, index) => {
      const fare = Math.round((baseFare * (0.9 + seeded(seed + dep) * 0.35) + index * 120) / 10) * 10;
      services.push(makeLeg('flight', a, b, 'Economy', 'Multiple airlines', dep, duration, fare, airKm, 'DEMO', {
        comfort: 8,
        fromTerminal: `${a.name} Airport (${a.airportCode})`,
        toTerminal: `${b.name} Airport (${b.airportCode})`,
        note: 'Illustrative flight corridor. Airline, schedule and fare must be verified with a booking partner.'
      }));
    });
  }

  if (RAIL_PAIRS.has(cacheKey) && a.rail && b.rail) {
    const duration = Math.round(45 + (roadKm / 57) * 60);
    const deps = [Math.round(390 + jitter(4)), Math.round(990 + jitter(5))];
    deps.forEach((dep, index) => {
      const classes = [
        { label: '3A', multiplier: 1, comfort: 6.5 },
        { label: 'SL', multiplier: 0.56, comfort: 3.8 }
      ];
      classes.forEach((cls, classIndex) => {
        const fare = Math.round(((260 + roadKm * 0.92) * cls.multiplier + index * 45) / 10) * 10;
        services.push(makeLeg('train', a, b, cls.label, 'Indian Railways (illustrative corridor)', dep + classIndex * 5, duration + (cls.label === 'SL' ? 20 : 0), fare, roadKm, 'DEMO', {
          comfort: cls.comfort,
          fromTerminal: `${a.name} station (${a.railCode})`,
          toTerminal: `${b.name} station (${b.railCode})`,
          note: 'No specific train number or live seat availability is shown. Verify trains on IRCTC.'
        }));
      });
    });
  }

  if (a.bus && b.bus && roadKm <= 680) {
    const duration = Math.round(30 + (roadKm / 43) * 60);
    const dep = Math.round(560 + jitter(6));
    const classes = [
      { label: 'AC Seater/Sleeper', multiplier: 1, comfort: 5 },
      { label: 'Non-AC Seater', multiplier: 0.64, comfort: 3.2 }
    ];
    classes.forEach((cls, index) => {
      const fare = Math.round((150 + roadKm * 1.05) * cls.multiplier / 10) * 10;
      services.push(makeLeg('bus', a, b, cls.label, 'State / private bus operators', dep + index * 25, duration, fare, roadKm, 'DEMO', {
        comfort: cls.comfort,
        fromTerminal: `${a.name} bus terminal`,
        toTerminal: `${b.name} bus terminal`,
        note: 'Illustrative coach corridor. Operators, boarding points and seats must be verified on a bus marketplace.'
      }));
    });
  }

  if (roadKm <= 1000) {
    const cabDuration = Math.round((roadKm / 51) * 60 + 30);
    const cabFare = Math.round((700 + roadKm * 13.5 + (roadKm > 300 ? 1100 : 0)) / 10) * 10;
    services.push(makeLeg('cab', a, b, 'Private cab', 'Outstation cab aggregators', 420, cabDuration, cabFare, roadKm, 'ESTIMATED', {
      comfort: 7,
      note: 'Estimated point-to-point cab quote. Actual availability, tolls and driver allowance vary.'
    }));

    const fuel = (roadKm / 14) * 106;
    const tolls = roadKm * 1.15;
    const duration = Math.round((roadKm / 50) * 60);
    services.push(makeLeg('self-drive', a, b, 'Own vehicle', 'Self-drive estimate', 360, duration, Math.round((fuel + tolls) / 10) * 10, roadKm, 'ESTIMATED', {
      comfort: 6,
      note: `Fuel estimate assumes 14 km/l at ₹106/l; tolls estimated at ₹1.15/km. Edit assumptions in the road-trip planner.`
    }));
  }

  services.sort((x, y) => x.departMin - y.departMin || x.fare - y.fare);
  serviceCache.set(cacheKey, services);
  return services;
}

export function getDirectServices(fromId, toId) {
  return servicesForPair(fromId, toId);
}

export function hasDirectCorridor(fromId, toId) {
  return servicesForPair(fromId, toId).length > 0;
}

function comfortFor(legs) {
  if (!legs.length) return 5;
  const total = legs.reduce((sum, leg) => sum + leg.durationMin, 0) || 1;
  const weighted = legs.reduce((sum, leg) => sum + leg.comfort * leg.durationMin, 0) / total;
  return Math.max(1, Math.round((weighted - (legs.length - 1) * 0.45) * 10) / 10);
}

function buildJourneyObject({ origin, destination, date, legs, waits, type }) {
  const first = legs[0];
  const last = legs[legs.length - 1];
  const departAbs = first.departMin;
  let arrivalAbs = last.arriveMin;
  // account for overnight departures added by the scheduler
  const firstLegDepartureDay = first.dayOffset || 0;
  const lastLegArrivalDay = (last.dayOffset || 0) + Math.floor(last.arriveMin / 1440);
  if (type === 'direct') {
    arrivalAbs = first.arriveMin;
  } else {
    arrivalAbs = last.arriveMin + (last.dayOffset || 0) * 1440;
  }
  const departureAt = isoAt(date, departAbs);
  const arrivalAt = isoAt(date, arrivalAbs);
  const totalDurationMin = arrivalAbs - departAbs;
  const totalWaitMin = waits.reduce((a, b) => a + b, 0);
  const totalFare = legs.reduce((sum, leg) => sum + leg.fare, 0);
  const totalDistanceKm = legs.reduce((sum, leg) => sum + leg.distanceKm, 0);
  const modes = [...new Set(legs.map((leg) => leg.mode))];
  const dataStatus = legs.some((leg) => leg.dataStatus === 'DEMO') ? 'DEMO' : 'ESTIMATED';
  const overnightWait = totalWaitMin > 480;
  const warnings = [
    'Illustrative schedule and estimated fare. No live availability is represented.',
    'Minimum connection buffers are applied but station transfers remain your responsibility.'
  ];
  if (overnightWait) warnings.push(`Includes a long wait of about ${formatDuration(Math.max(...waits))} at a connection point.`);
  if (modes.length > 1) warnings.push('Different modes may use different terminals and separate tickets.');

  const label = modes.map((m) => MODE_LABELS[m]).join(' + ');
  return {
    id: `${type}-${legs.map((leg) => `${leg.mode}-${leg.from}-${leg.to}-${leg.departMin}-${leg.class}`).join('_')}`,
    type, modeLabel: label, modes,
    origin, destination, date,
    legs,
    transfers: legs.length - 1,
    totalFare,
    currency: 'INR',
    fareStatus: 'ESTIMATED',
    totalDurationMin,
    totalWaitMin,
    totalDistanceKm,
    comfort: comfortFor(legs),
    departureAt,
    arrivalAt,
    departureTime: timeLabel(departAbs),
    arrivalTime: timeLabel(arrivalAbs),
    arrivalDateOffset: Math.floor(arrivalAbs / 1440),
    dataStatus,
    bookingPartnerIds: [...new Set(legs.map((leg) => leg.bookingPartnerId).filter(Boolean))],
    warnings,
    meta: {
      scheduleStatus: 'ILLUSTRATIVE', fareStatus: 'ESTIMATED', availability: 'NOT_LIVE',
      note: 'Generated from curated corridors, not a live transport feed.'
    }
  };
}

function scheduleSequence(cityIds, date, preference = 'balanced', maxWaitMin = 1080) {
  let currentAbs = null;
  let dayOffset = 0;
  const legs = [];
  const waits = [];
  for (let i = 0; i < cityIds.length - 1; i += 1) {
    const from = cityIds[i];
    const to = cityIds[i + 1];
    const services = servicesForPair(from, to);
    if (!services.length) return null;
    let chosen = null;
    for (const service of services) {
      let depDay = 0;
      if (currentAbs !== null) {
        const buffer = transferBuffer(legs[legs.length - 1]?.mode, service.mode);
        const earliest = currentAbs + buffer;
        let candidateAbs = service.departMin;
        while (candidateAbs < earliest) candidateAbs += 1440;
        const wait = candidateAbs - currentAbs;
        if (wait > maxWaitMin) continue;
        depDay = Math.round((candidateAbs - service.departMin) / 1440);
        const score = preference === 'cheapest'
          ? service.fare + wait * 0.15
          : preference === 'fastest'
            ? candidateAbs + service.durationMin * 0.8
            : service.fare / 22 + candidateAbs * 0.35 + service.durationMin * 0.55;
        if (!chosen || score < chosen.score) {
          chosen = { service, depDay, candidateAbs, wait, score };
        }
      }
    }
    if (!chosen) {
      // earliest leg: pick lowest scoring service from its own departure
      const scored = services.map((s) => ({
        service: s,
        depDay: 0,
        candidateAbs: s.departMin,
        wait: 0,
        score: preference === 'cheapest' ? s.fare : preference === 'fastest' ? s.departMin + s.durationMin * 0.8 : s.fare / 22 + s.departMin * 0.3 + s.durationMin * 0.5
      })).sort((a, b) => a.score - b.score);
      chosen = scored[0];
    }
    if (!chosen) return null;
    if (currentAbs === null) {
      // For the first leg, use its own departure day 0.
      currentAbs = chosen.service.departMin + chosen.service.durationMin;
    } else {
      currentAbs = chosen.candidateAbs + chosen.service.durationMin;
      waits.push(chosen.wait);
    }
    dayOffset = chosen.depDay;
    const leg = { ...chosen.service, dayOffset: chosen.depDay };
    legs.push(leg);
  }
  return { legs, waits: waits.length ? waits : [0] };
}

function abstractGraph() {
  const edges = [];
  const seen = new Set();
  const eligible = CITIES.filter((c) => c.hub || c.tier === 1 || c.airport || c.rail || c.bus);
  for (const a of eligible) {
    for (const b of eligible) {
      if (a.id === b.id) continue;
      const services = servicesForPair(a.id, b.id).filter((s) => ['flight', 'train', 'bus'].includes(s.mode));
      if (!services.length) continue;
      const best = services.reduce((min, s) => {
        const generalized = s.fare / 18 + s.durationMin * 0.7;
        return generalized < min.generalized ? { generalized, service: s } : min;
      }, { generalized: Infinity, service: null });
      const key = `${a.id}->${b.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({
        from: a.id, to: b.id, weight: best.generalized,
        mode: best.service.mode, service: best.service
      });
    }
  }
  return buildGraph(edges);
}

let cachedAbstractGraph = null;
function getAbstractGraph() {
  if (!cachedAbstractGraph) cachedAbstractGraph = abstractGraph();
  return cachedAbstractGraph;
}

function passesFilters(journey, filters = {}) {
  if (!filters) return true;
  if (filters.modes?.length && !journey.modes.some((m) => filters.modes.includes(m))) return false;
  if (filters.classes?.length) {
    const classes = journey.legs.map((l) => l.class.toLowerCase());
    if (!filters.classes.some((c) => classes.some((cls) => cls.includes(c.toLowerCase())))) return false;
  }
  if (filters.maxBudget && journey.totalFare > Number(filters.maxBudget)) return false;
  if (filters.maxDurationMin && journey.totalDurationMin > Number(filters.maxDurationMin)) return false;
  if (filters.minComfort && journey.comfort < Number(filters.minComfort)) return false;
  if (filters.ac !== undefined) {
    const isAc = journey.legs.every((l) => !/non-ac/i.test(l.class));
    if (filters.ac === true && !isAc) return false;
    if (filters.ac === false && !journey.legs.some((l) => /non-ac/i.test(l.class) || /SL/i.test(l.class))) return false;
  }
  const dep = journey.legs[0].departMin % 1440;
  if (filters.departureAfter !== undefined && dep < Number(filters.departureAfter)) return false;
  if (filters.departureBefore !== undefined && dep > Number(filters.departureBefore)) return false;
  const arr = journey.legs[journey.legs.length - 1].arriveMin % 1440;
  if (filters.arrivalAfter !== undefined && arr < Number(filters.arrivalAfter)) return false;
  if (filters.arrivalBefore !== undefined && arr > Number(filters.arrivalBefore)) return false;
  return true;
}

/**
 * Core comparison function. Returns ranked direct and multimodal options for a date.
 */
export function searchRoutes({
  origin,
  destination,
  date,
  priority = 'balanced',
  maxTransfers = 1,
  filters = {},
  limit = 24
}) {
  if (!CITY_BY_ID[origin] || !CITY_BY_ID[destination]) throw new Error('Unknown origin or destination city');
  if (origin === destination) throw new Error('Origin and destination must be different');
  const originCity = CITY_BY_ID[origin];
  const destinationCity = CITY_BY_ID[destination];
  const results = [];
  const direct = servicesForPair(origin, destination);
  for (const service of direct) {
    const leg = { ...service, dayOffset: 0 };
    results.push(buildJourneyObject({
      origin, destination, date, legs: [leg], waits: [0], type: 'direct'
    }));
  }

  if (maxTransfers > 0) {
    const hubs = CITIES.filter((c) => c.hub && c.id !== origin && c.id !== destination);
    const directHaversine = haversineKm(originCity, destinationCity);
    const maxDetour = directHaversine * 2.8 + 500;
    for (const hub of hubs) {
      if (haversineKm(originCity, hub) + haversineKm(hub, destinationCity) > maxDetour) continue;
      const firstLegs = servicesForPair(origin, hub.id);
      const secondLegs = servicesForPair(hub.id, destination);
      if (!firstLegs.length || !secondLegs.length) continue;
      const combos = [];
      for (const first of firstLegs) {
        for (const second of secondLegs) {
          if (first.mode === 'cab' || first.mode === 'self-drive' || second.mode === 'cab' || second.mode === 'self-drive') continue;
          if (first.from === hub.id || second.to === hub.id) continue;
          const buffer = transferBuffer(first.mode, second.mode);
          let secondDay = 0;
          let depAbs = second.departMin;
          while (depAbs < first.arriveMin + buffer) {
            depAbs += 1440;
            secondDay += 1;
          }
          const waitMin = depAbs - first.arriveMin;
          if (waitMin > 1080) continue;
          const totalDuration = depAbs + second.durationMin - first.departMin;
          const totalFare = first.fare + second.fare;
          combos.push({ first, second, secondDay, waitMin, totalDuration, totalFare });
        }
      }
      combos.sort((a, b) => {
        const wa = priority === 'cheapest' ? a.totalFare : priority === 'fastest' ? a.totalDuration : a.totalFare / 25 + a.totalDuration + a.waitMin * 0.4;
        const wb = priority === 'cheapest' ? b.totalFare : priority === 'fastest' ? b.totalDuration : b.totalFare / 25 + b.totalDuration + b.waitMin * 0.4;
        return wa - wb;
      });
      for (const combo of combos.slice(0, 2)) {
        const journey = buildJourneyObject({
          origin, destination, date,
          legs: [
            { ...combo.first, dayOffset: 0 },
            { ...combo.second, dayOffset: combo.secondDay }
          ],
          waits: [combo.waitMin],
          type: 'connection'
        });
        results.push(journey);
      }
    }

    // Add Yen K-shortest sequences for two-transfer alternatives.
    if (maxTransfers >= 2) {
      try {
        const graph = getAbstractGraph();
        const paths = yenKShortestPaths(graph, origin, destination, 8, { weight: 'weight' });
        for (const candidate of paths) {
          if (candidate.path.length < 3 || candidate.path.length > 4) continue;
          const scheduled = scheduleSequence(candidate.path, date, priority);
          if (!scheduled) continue;
          const journey = buildJourneyObject({
            origin, destination, date, legs: scheduled.legs, waits: scheduled.waits, type: 'connection'
          });
          if (journey.totalDurationMin > 4320) continue;
          results.push(journey);
        }
      } catch {
        /* keep results collected so far */
      }
    }
  }

  // Deduplicate by route signature, then rank.
  const deduped = new Map();
  for (const journey of results) {
    const signature = journey.legs.map((leg) => `${leg.mode}:${leg.from}>${leg.to}:${leg.departMin}:${leg.class}`).join('|');
    if (!deduped.has(signature) || deduped.get(signature).totalFare > journey.totalFare) deduped.set(signature, journey);
  }
  let list = [...deduped.values()].filter((journey) => passesFilters(journey, filters));
  const ranked = rankJourneys(list, priority);
  return {
    origin: originCity,
    destination: destinationCity,
    date,
    priority,
    count: ranked.length,
    options: ranked.slice(0, limit),
    allCount: ranked.length,
    meta: {
      dataStatus: 'DEMO',
      scheduleStatus: 'ILLUSTRATIVE',
      fareStatus: 'ESTIMATED',
      liveAvailability: false,
      generatedAt: new Date().toISOString(),
      disclaimer: 'These are illustrative routes generated from curated corridors. Verify live schedules, fares and availability with the linked partners before booking.'
    }
  };
}

export function applySort(options, sort) {
  return sortJourneys(options, sort);
}

export function bestOptionForLeg(origin, destination, date, priority = 'balanced') {
  const result = searchRoutes({ origin, destination, date, priority, maxTransfers: 1, limit: 6 });
  return result;
}

/**
 * Break journey planner: validates each leg, enforces connection buffers,
 * and returns the best option per leg plus alternatives and stopover ideas.
 */
export function planBreakJourney({ stops, startDate, priority = 'balanced', travellers = 1, filters = {} }) {
  if (!Array.isArray(stops) || stops.length < 3) throw new Error('Provide an origin, at least one stop, and a destination');
  const uniqueAdjacent = stops.every((stop, index) => index === 0 || stop !== stops[index - 1]);
  if (!uniqueAdjacent) throw new Error('Remove repeated adjacent stops');
  const legs = [];
  let date = startDate;
  let totalFare = 0;
  let totalDurationMin = 0;
  let totalWaitMin = 0;
  let feasible = true;
  const warnings = [];

  for (let i = 0; i < stops.length - 1; i += 1) {
    const from = stops[i];
    const to = stops[i + 1];
    if (!CITY_BY_ID[from] || !CITY_BY_ID[to]) {
      return { feasible: false, error: `Unknown city in leg ${i + 1}`, legs: [] };
    }
    const result = searchRoutes({ origin: from, destination: to, date, priority, maxTransfers: 1, filters, limit: 8 });
    const options = result.options;
    if (!options.length) {
      feasible = false;
      legs.push({ from, to, date, options: [], error: 'No illustrative connection found for this leg.' });
      warnings.push(`No viable option found for ${CITY_BY_ID[from].name} → ${CITY_BY_ID[to].name}. Try a nearby hub.`);
      date = addDaysIso(date, 1);
      continue;
    }
    const best = options[0];
    totalFare += best.totalFare * travellers;
    totalDurationMin += best.totalDurationMin;
    totalWaitMin += best.totalWaitMin;
    legs.push({
      from, to, date,
      fromName: CITY_BY_ID[from].name,
      toName: CITY_BY_ID[to].name,
      best,
      alternatives: options.slice(1, 4)
    });
    if (best.arrivalDateOffset > 0) {
      warnings.push(`The ${CITY_BY_ID[from].name} → ${CITY_BY_ID[to].name} leg arrives after midnight; book the next leg with a buffer.`);
    }
    date = addDaysIso(date, Math.max(1, best.arrivalDateOffset));
  }

  const gapWarnings = [];
  const stopovers = [];
  for (let i = 1; i < stops.length - 1; i += 1) {
    const city = CITY_BY_ID[stops[i]];
    const staySuggestion = CITIES.filter((c) => c.id !== city.id).sort((a, b) => haversineKm(city, a) - haversineKm(city, b)).slice(0, 2);
    stopovers.push({
      city: stops[i],
      name: city.name,
      suggestedNights: 1,
      note: `Consider an overnight stop in ${city.name}. Hotel and sightseeing suggestions are demonstration data.`,
      nearbyIdeas: staySuggestion.map((c) => c.name)
    });
  }

  if (legs.some((leg) => !leg.best)) feasible = false;
  return {
    feasible,
    stops: stops.map((id) => CITY_BY_ID[id]),
    startDate,
    priority,
    travellers,
    totalFare,
    totalDurationMin,
    totalWaitMin,
    currency: 'INR',
    legs,
    stopovers,
    warnings: [...new Set([...warnings, ...gapWarnings])],
    meta: {
      liveAvailability: false,
      scheduleStatus: 'ILLUSTRATIVE',
      note: 'Each leg is checked for a minimum connection buffer. Overnight and terminal transfers are estimates, not guarantees.'
    }
  };
}

export function citySuggestions(query, limit = 8) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return CITIES.slice(0, limit).map((city) => ({
    type: 'city', id: city.id, cityId: city.id, label: city.name, sublabel: 'City', code: null, lat: city.lat, lng: city.lng
  }));
  const matches = [];
  for (const city of CITIES) {
    const haystack = `${city.name} ${city.airportCode || ''} ${city.railCode || ''} ${city.stateId}`.toLowerCase();
    if (!haystack.includes(q)) continue;
    const base = { cityId: city.id, lat: city.lat, lng: city.lng };
    if (city.name.toLowerCase().startsWith(q)) matches.push({ rank: 0, item: { ...base, type: 'city', id: city.id, label: city.name, sublabel: 'City', code: null } });
    if (city.airport && (city.airportCode || '').toLowerCase().includes(q)) matches.push({ rank: 1, item: { ...base, type: 'airport', id: `airport-${city.id}`, label: `${city.name} Airport`, sublabel: city.airportCode, code: city.airportCode } });
    if (city.rail && (city.railCode || '').toLowerCase().includes(q)) matches.push({ rank: 2, item: { ...base, type: 'railway', id: `rail-${city.id}`, label: `${city.name} Railway Station`, sublabel: city.railCode, code: city.railCode } });
    if (city.name.toLowerCase().includes(q) && !city.name.toLowerCase().startsWith(q)) matches.push({ rank: 3, item: { ...base, type: 'city', id: city.id, label: city.name, sublabel: 'City', code: null } });
  }
  return matches.sort((a, b) => a.rank - b.rank).slice(0, limit).map((m) => m.item);
}

export function routeGeometry(journey) {
  const points = [journey.origin, ...journey.legs.map((leg) => leg.to)];
  const mapped = points.map((id) => CITY_BY_ID[id]).filter(Boolean).map((city) => ({ id: city.id, name: city.name, lat: city.lat, lng: city.lng }));
  const segments = [];
  for (let i = 0; i < mapped.length - 1; i += 1) {
    segments.push({ mode: journey.legs[i].mode, points: interpolateGreatCircle(mapped[i], mapped[i + 1], 18) });
  }
  return { stops: mapped, segments };
}

export { PRIORITIES, MODE_LABELS, formatDuration };
