import { ApiError } from '../utils/http.js';
import { cleanText, isoDate, oneOf, intNumber, decimalNumber } from '../utils/validate.js';
import { CITIES, CITY_BY_ID } from '../data/content.js';
import { searchRoutes, planBreakJourney, citySuggestions, routeGeometry, PRIORITIES, MODE_LABELS } from '../algorithms/route-engine.js';
import { getRoadRoute } from '../integrations/osrm.js';
import { haversineKm, formatDuration } from '../algorithms/geo.js';

const PRIORITY_IDS = PRIORITIES.map((priority) => priority.id);

function normalizeFilters(input) {
  const filters = {};
  if (!input || typeof input !== 'object') return filters;
  if (Array.isArray(input.modes)) filters.modes = input.modes.filter((mode) => MODE_LABELS[mode]).slice(0, 5);
  if (Array.isArray(input.classes)) filters.classes = input.classes.slice(0, 6).map((value) => cleanText(value, { field: 'Class', max: 30 }));
  if (input.maxBudget !== undefined && input.maxBudget !== '') filters.maxBudget = decimalNumber(input.maxBudget, { field: 'Max budget', min: 1, max: 1_000_000 });
  if (input.maxDurationMin !== undefined && input.maxDurationMin !== '') filters.maxDurationMin = intNumber(input.maxDurationMin, { field: 'Max duration', min: 30, max: 20_000 });
  if (input.minComfort !== undefined && input.minComfort !== '') filters.minComfort = decimalNumber(input.minComfort, { field: 'Minimum comfort', min: 1, max: 10 });
  if (input.ac !== undefined) filters.ac = input.ac === true || input.ac === 'true';
  for (const key of ['departureAfter', 'departureBefore', 'arrivalAfter', 'arrivalBefore']) {
    if (input[key] !== undefined && input[key] !== '') filters[key] = intNumber(input[key], { field: key, min: 0, max: 1439 });
  }
  return filters;
}

function validateSearch(input) {
  const origin = cleanText(input.origin, { field: 'Origin', required: true, max: 60 });
  const destination = cleanText(input.destination, { field: 'Destination', required: true, max: 60 });
  if (!CITY_BY_ID[origin]) throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown origin city id.');
  if (!CITY_BY_ID[destination]) throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown destination city id.');
  if (origin === destination) throw new ApiError(400, 'VALIDATION_ERROR', 'Origin and destination must be different.');
  const date = isoDate(input.date, { field: 'Travel date' });
  return {
    origin,
    destination,
    date,
    priority: oneOf(input.priority || 'balanced', PRIORITY_IDS, { field: 'Priority', fallback: 'balanced' }),
    maxTransfers: intNumber(input.maxTransfers ?? 1, { field: 'Maximum changes', min: 0, max: 2 }),
    filters: normalizeFilters(input.filters),
    limit: intNumber(input.limit ?? 24, { field: 'Limit', min: 1, max: 40 })
  };
}

function withGeometry(result, limit = 6) {
  return {
    ...result,
    options: result.options.map((option, index) => ({
      ...option,
      geometry: index < limit ? routeGeometry(option) : undefined
    }))
  };
}

export function registerTransportRoutes(router) {
  router.get('/api/routes/priorities', () => ({
    priorities: PRIORITIES,
    modes: Object.entries(MODE_LABELS).map(([id, label]) => ({ id, label })),
    note: 'Route options are generated from curated corridors. They are demonstration options, not live schedules or availability.'
  }));

  router.get('/api/routes/cities', ({ query }) => {
    let rows = CITIES;
    if (query.q) {
      const q = String(query.q).toLowerCase();
      rows = rows.filter((city) => city.name.toLowerCase().includes(q) || city.stateId.includes(q));
    }
    if (query.hub === 'true') rows = rows.filter((city) => city.hub);
    if (query.airport === 'true') rows = rows.filter((city) => city.airport);
    if (query.rail === 'true') rows = rows.filter((city) => city.rail);
    return {
      items: rows.map((city) => ({
        id: city.id,
        name: city.name,
        stateId: city.stateId,
        lat: city.lat,
        lng: city.lng,
        airport: city.airport,
        airportCode: city.airportCode || null,
        rail: city.rail,
        railCode: city.railCode || null,
        hub: city.hub || false
      })),
      count: rows.length
    };
  });

  router.get('/api/routes/suggest', ({ query }) => {
    const suggestions = citySuggestions(query.q || '', 10);
    return { items: suggestions };
  });

  router.post('/api/routes/search', (ctx) => {
    const input = validateSearch(ctx.body);
    const result = searchRoutes(input);
    return withGeometry(result, ctx.body.includeGeometry === false ? 0 : 6);
  });

  router.post('/api/routes/compare', (ctx) => {
    const input = validateSearch(ctx.body);
    const result = searchRoutes(input);
    const withBadges = withGeometry(result, ctx.body.includeGeometry === false ? 0 : 8);
    return {
      ...withBadges,
      comparison: {
        cheapest: result.options.reduce((best, option) => (!best || option.totalFare < best.totalFare ? { id: option.id, fare: option.totalFare, label: option.modeLabel } : best), null),
        fastest: result.options.reduce((best, option) => (!best || option.totalDurationMin < best.totalDurationMin ? { id: option.id, durationMin: option.totalDurationMin, label: option.modeLabel } : best), null),
        fewestChanges: result.options.reduce((best, option) => (!best || option.transfers < best.transfers ? { id: option.id, transfers: option.transfers, label: option.modeLabel } : best), null),
        mostComfortable: result.options.reduce((best, option) => (!best || option.comfort > best.comfort ? { id: option.id, comfort: option.comfort, label: option.modeLabel } : best), null)
      },
      whatIsLive: {
        schedules: false,
        fares: false,
        availability: false,
        note: 'All options are generated from curated corridors with estimated fares. No live railway, airline or bus inventory is queried.'
      }
    };
  });

  router.post('/api/routes/multimodal', (ctx) => {
    const input = validateSearch({ ...ctx.body, maxTransfers: ctx.body.maxTransfers ?? 2 });
    if (!intNumber(input.maxTransfers, { field: 'Maximum changes', min: 1, max: 2 })) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Multimodal planning needs at least one change.');
    }
    const result = searchRoutes({ ...input, maxTransfers: 2 });
    const geometric = withGeometry(result, 8);
    const multi = geometric.options.filter((option) => option.modes.length > 1);
    return {
      ...geometric,
      options: geometric.options.filter((option) => option.transfers > 0 || option.modes.length > 1),
      multimodalCount: multi.length,
      note: 'Each change includes a minimum connection buffer. Self-transfer between terminals remains the traveller’s responsibility.'
    };
  });

  router.post('/api/routes/break-journey', (ctx) => {
    const stops = Array.isArray(ctx.body.stops) ? ctx.body.stops.slice(0, 6) : [];
    if (stops.length < 3) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide an origin, at least one stop and a destination.');
    const cleanStops = stops.map((stop, index) => {
      const id = cleanText(stop, { field: `Stop ${index + 1}`, required: true, max: 60 });
      if (!CITY_BY_ID[id]) throw new ApiError(400, 'VALIDATION_ERROR', `Unknown city in stop ${index + 1}.`);
      return id;
    });
    if (new Set(cleanStops).size !== cleanStops.length) throw new ApiError(400, 'VALIDATION_ERROR', 'A stop cannot repeat.');
    const startDate = isoDate(ctx.body.startDate, { field: 'Start date' });
    const priority = oneOf(ctx.body.priority || 'balanced', PRIORITY_IDS, { field: 'Priority', fallback: 'balanced' });
    const travellers = intNumber(ctx.body.travellers ?? 1, { field: 'Travellers', min: 1, max: 20 });
    const result = planBreakJourney({
      stops: cleanStops,
      startDate,
      priority,
      travellers,
      filters: normalizeFilters(ctx.body.filters)
    });
    if (result.error) throw new ApiError(400, 'VALIDATION_ERROR', result.error);
    return result;
  });

  router.post('/api/routes/road-trip', async (ctx) => {
    const body = ctx.body;
    let from = null;
    let to = null;
    if (body.origin && body.destination) {
      from = CITY_BY_ID[body.origin];
      to = CITY_BY_ID[body.destination];
      if (!from || !to) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide known city ids for origin and destination.');
      from = { lat: from.lat, lng: from.lng, name: from.name };
      to = { lat: to.lat, lng: to.lng, name: to.name };
    } else {
      from = { lat: Number(body.originLat), lng: Number(body.originLng), name: body.originName || 'Origin' };
      to = { lat: Number(body.destinationLat), lng: Number(body.destinationLng), name: body.destinationName || 'Destination' };
      if (![from.lat, from.lng, to.lat, to.lng].every(Number.isFinite)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Provide cities or valid coordinates.');
      }
    }
    const mileage = decimalNumber(body.assumptions?.mileage ?? 14, { field: 'Mileage', min: 2, max: 40 });
    const fuelPrice = decimalNumber(body.assumptions?.fuelPrice ?? 106, { field: 'Fuel price', min: 20, max: 300 });
    const tollPerKm = decimalNumber(body.assumptions?.tollPerKm ?? 1.15, { field: 'Toll per km', min: 0, max: 20 });
    const nightlyStay = decimalNumber(body.assumptions?.nightlyStay ?? 3500, { field: 'Nightly stay', min: 0, max: 100000 });
    const route = await getRoadRoute(from, to, { orsKey: ctx.services.orsKey });
    const fuel = Math.round((route.distanceKm / mileage) * fuelPrice);
    const tolls = Math.round(route.distanceKm * tollPerKm);
    const drivingDays = Math.max(1, Math.ceil(route.durationMin / 540));
    const nights = Math.max(0, drivingDays - 1) + (body.extraNights ? intNumber(body.extraNights, { field: 'Extra nights', min: 0, max: 20 }) : 0);
    const stay = Math.round(nights * nightlyStay);
    const midpoint = route.geometry?.[Math.floor((route.geometry.length || 1) / 2)] || { lat: (from.lat + to.lat) / 2, lng: (from.lng + to.lng) / 2 };
    const nearestStop = CITIES.map((city) => ({ city, km: haversineKm(city, midpoint) })).sort((a, b) => a.km - b.km)[0];
    const breaks = [];
    const legs = Math.max(1, Math.round(route.durationMin / 120));
    for (let i = 1; i < legs && i < 6; i += 1) {
      const point = route.geometry?.[Math.floor((route.geometry.length * i) / legs)];
      if (point) breaks.push({ afterMinutes: i * 120, lat: point.lat, lng: point.lng, note: 'Suggested stretch break; no facility is verified.' });
    }
    return {
      from,
      to,
      routing: route,
      costs: {
        currency: 'INR',
        assumptions: { mileageKmPerLitre: mileage, fuelPricePerLitre: fuelPrice, tollPerKm, nightlyStay },
        fuel,
        tolls,
        stay,
        parking: Math.round(route.distanceKm * 0.2),
        total: fuel + tolls + stay + Math.round(route.distanceKm * 0.2),
        drivingDays,
        nights,
        note: 'Costs are ESTIMATED from your editable assumptions. Fuel prices, tolls and stays vary; no live pricing is used.'
      },
      schedule: {
        totalDurationMin: route.durationMin,
        durationLabel: formatDuration(route.durationMin),
        recommendedBreaks: breaks,
        suggestedNightStop: nights ? { cityId: nearestStop.city.id, name: nearestStop.city.name, distanceFromMidpointKm: Math.round(nearestStop.km), note: 'Nearest seeded city to the route midpoint; not a hotel recommendation.' } : null
      },
      mapNote: 'Geometry follows the live road route where available. Break points are evenly spaced suggestions, not verified rest stops.',
      dataStatus: route.fallback ? 'ESTIMATED' : 'LIVE_VERIFIED'
    };
  });

  router.get('/api/routes/distances', ({ query }) => {
    if (!query.from || !query.to) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide from and to city ids.');
    const a = CITY_BY_ID[query.from];
    const b = CITY_BY_ID[query.to];
    if (!a || !b) throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown city id.');
    return {
      from: { id: a.id, name: a.name },
      to: { id: b.id, name: b.name },
      greatCircleKm: Math.round(haversineKm(a, b)),
      estimatedRoadKm: Math.round(haversineKm(a, b) * 1.23),
      note: 'Straight-line and factor-based road estimate. Use the road-trip endpoint for live routing.'
    };
  });
}
