import { SAMPLE_CITY_PAIRS, SAMPLE_ROUTES } from './route-sample-data.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date;
}

function combineDateAndTime(isoDate, dayOffset, time) {
  const date = addDays(isoDate, dayOffset);
  const [hours, minutes] = String(time).split(':').map(Number);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function minutesBetween(start, end) {
  return Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / MINUTE));
}

function nightOverlapMinutes(start, end) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (endDate <= startDate) return 0;

  let total = 0;
  const day = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const lastDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

  while (day <= lastDay) {
    const windows = [
      [new Date(day), new Date(day.getTime() + 6 * HOUR)],
      [new Date(day.getTime() + 22 * HOUR), new Date(day.getTime() + 24 * HOUR)]
    ];
    for (const [windowStart, windowEnd] of windows) {
      const overlap = Math.min(endDate, windowEnd) - Math.max(startDate, windowStart);
      if (overlap > 0) total += overlap / MINUTE;
    }
    day.setDate(day.getDate() + 1);
  }

  return Math.round(total);
}

function materializeRoute(template, date) {
  const legs = template.legs.map((leg) => {
    const start = combineDateAndTime(date, leg.start.day, leg.start.time);
    const end = combineDateAndTime(date, leg.end.day, leg.end.time);
    if (end <= start) {
      throw new Error(`Sample route ${template.id} has an end time before its start time.`);
    }
    return {
      mode: leg.mode,
      start: { place: leg.start.place, at: start.toISOString() },
      end: { place: leg.end.place, at: end.toISOString() },
      duration: minutesBetween(start, end),
      fare: Number(leg.fare) || 0,
      fareType: leg.fareType === 'vehicle' ? 'vehicle' : 'per-person',
      provider: leg.provider,
      link: leg.link
    };
  });

  return {
    id: template.id,
    label: template.label,
    date,
    legs
  };
}

export function getOrigins() {
  return [...new Set(SAMPLE_CITY_PAIRS.map((pair) => pair.from))];
}

export function getDestinationsForOrigin(origin) {
  return [
    ...new Set(
      SAMPLE_CITY_PAIRS.filter((pair) => pair.from === origin).map((pair) => pair.to)
    )
  ];
}

/**
 * The single data-access entry point. A real route API can replace the sample
 * lookup here without changing the page or result calculations.
 */
export async function getRoutes(from, to, date) {
  const templates = SAMPLE_ROUTES[`${from}|${to}`] || [];
  return templates.map((template) => materializeRoute(template, date));
}

export function getRouteBreaks(route) {
  const breaks = [];
  for (let index = 0; index < route.legs.length - 1; index += 1) {
    const leg = route.legs[index];
    const nextLeg = route.legs[index + 1];
    const start = new Date(leg.end.at);
    const end = new Date(nextLeg.start.at);
    const waitMinutes = minutesBetween(start, end);
    if (waitMinutes <= 0) continue;

    const nightMinutes = nightOverlapMinutes(start, end);
    const overnight =
      waitMinutes >= 180 &&
      (nightMinutes >= 60 || start.getHours() >= 22 || end.getHours() <= 6);

    breaks.push({
      afterLegIndex: index,
      place: leg.end.place,
      nextPlace: nextLeg.start.place,
      start: start.toISOString(),
      end: end.toISOString(),
      waitMinutes,
      nightMinutes,
      overnight
    });
  }
  return breaks;
}

export function getRouteStops(route) {
  const stops = [];
  const add = (place) => {
    if (place && stops[stops.length - 1] !== place) stops.push(place);
  };
  for (const leg of route.legs) {
    add(leg.start.place);
    add(leg.end.place);
  }
  return stops;
}

export function getLegFare(leg, travellers) {
  const count = Math.max(1, Math.floor(Number(travellers) || 1));
  return leg.fareType === 'per-person' ? leg.fare * count : leg.fare;
}

function measureRoute(route, travellers) {
  const firstStart = route.legs[0]?.start?.at;
  const lastEnd = route.legs[route.legs.length - 1]?.end?.at;
  const totalMinutes = firstStart && lastEnd ? minutesBetween(firstStart, lastEnd) : 0;
  const totalFare = route.legs.reduce(
    (sum, leg) => sum + getLegFare(leg, travellers),
    0
  );
  const breaks = getRouteBreaks(route);
  const waitingMinutes = breaks.reduce((sum, item) => sum + item.waitMinutes, 0);
  const lateNightWaitMinutes = breaks.reduce((sum, item) => sum + item.nightMinutes, 0);

  return {
    ...route,
    breaks,
    metrics: {
      totalMinutes,
      totalFare,
      changes: Math.max(0, route.legs.length - 1),
      waitingMinutes,
      lateNightWaitMinutes
    },
    categories: []
  };
}

function normalized(value, min, max) {
  if (max === min) return 0;
  return (value - min) / (max - min);
}

export function buildRankedRoutes(routes, travellers) {
  if (!routes.length) return [];
  const measured = routes.map((route) => measureRoute(route, travellers));
  const times = measured.map((route) => route.metrics.totalMinutes);
  const fares = measured.map((route) => route.metrics.totalFare);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const minFare = Math.min(...fares);
  const maxFare = Math.max(...fares);

  for (const route of measured) {
    const timeScore = normalized(route.metrics.totalMinutes, minTime, maxTime);
    const fareScore = normalized(route.metrics.totalFare, minFare, maxFare);
    route.metrics.bestValueScore = timeScore * 0.5 + fareScore * 0.5;
  }

  const byBestValue = (a, b) =>
    a.metrics.bestValueScore - b.metrics.bestValueScore ||
    a.metrics.changes - b.metrics.changes ||
    a.metrics.totalMinutes - b.metrics.totalMinutes ||
    a.metrics.totalFare - b.metrics.totalFare;

  const byFastest = (a, b) =>
    a.metrics.totalMinutes - b.metrics.totalMinutes ||
    a.metrics.totalFare - b.metrics.totalFare ||
    a.metrics.changes - b.metrics.changes;

  const byCheapest = (a, b) =>
    a.metrics.totalFare - b.metrics.totalFare ||
    a.metrics.totalMinutes - b.metrics.totalMinutes ||
    a.metrics.changes - b.metrics.changes;

  const byComfort = (a, b) =>
    a.metrics.changes - b.metrics.changes ||
    a.metrics.lateNightWaitMinutes - b.metrics.lateNightWaitMinutes ||
    a.metrics.totalMinutes - b.metrics.totalMinutes ||
    a.metrics.totalFare - b.metrics.totalFare;

  const mark = (category, route) => {
    if (!route.categories.includes(category)) route.categories.push(category);
  };

  mark('Best Value', [...measured].sort(byBestValue)[0]);
  mark('Fastest', [...measured].sort(byFastest)[0]);
  mark('Cheapest', [...measured].sort(byCheapest)[0]);
  mark('Comfortable', [...measured].sort(byComfort)[0]);

  return [...measured].sort(byBestValue);
}
