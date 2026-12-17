import { ROUTE_ESTIMATES as EST } from '../route-estimates.js';
import { haversineKm } from './geo.js';
import { driveTable } from './osrm.js';
import { TtlCache } from './route-cache.js';
import { hasArchivedAirRoute, nearestHubs } from './transport-hubs.js';

const planCache = new TtlCache({
  ttlMs: 15 * 60 * 1000,
  maxEntries: 200,
  name: 'journey-plans'
});

export const SUPPORT_LABELS = Object.freeze({
  'archived-direct': 'Direct flight listed in archived route data - check availability',
  possible: 'Possible route, check availability',
  road: 'Direct road route - estimated'
});

const MODE_NAMES = Object.freeze({
  cab: 'Cab',
  train: 'Train',
  bus: 'Bus',
  flight: 'Flight'
});

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function titleCase(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function hubDisplayName(hub) {
  if (hub.kind === 'airport') {
    return `${hub.name}${hub.iata ? ` (${hub.iata})` : ''}`;
  }
  if (hub.kind === 'rail') {
    const name = hub.name === hub.name.toUpperCase() ? titleCase(hub.name) : hub.name;
    return hub.code ? `${name} (${hub.code})` : name;
  }
  return hub.city && !hub.name.toLowerCase().includes(hub.city.toLowerCase())
    ? `${hub.name}, ${hub.city}`
    : hub.name;
}

function placeRef(place) {
  return { name: place.name, lat: place.lat, lon: place.lon };
}

class RoadMatrix {
  constructor() {
    this.points = [];
    this.indexByKey = new Map();
    this.table = null;
  }

  add(point) {
    const key = `${point.lat.toFixed(4)},${point.lon.toFixed(4)}`;
    if (this.indexByKey.has(key)) return this.indexByKey.get(key);
    const index = this.points.length;
    this.points.push(point);
    this.indexByKey.set(key, index);
    return index;
  }

  async load() {
    this.table = await driveTable(this.points);
    return this;
  }

  between(a, b) {
    if (a === b) return { km: 0, minutes: 0 };
    const km = this.table?.distancesKm?.[a]?.[b];
    const minutes = this.table?.durationsMin?.[a]?.[b];
    if (!Number.isFinite(km) || !Number.isFinite(minutes)) return null;
    return { km, minutes };
  }
}

function selectHubs(kind, place) {
  const settings = EST.hubs[kind];
  if (kind === 'airport') {
    return nearestHubs('airport', place.lat, place.lon, {
      limit: 12,
      maxKm: settings.maxKm
    })
      .filter((hub) => hub.iata)
      .slice(0, settings.candidates);
  }
  return nearestHubs(kind, place.lat, place.lon, {
    limit: settings.candidates,
    maxKm: settings.maxKm
  });
}

function estimateFare(mode, km) {
  const rates = EST.fares[mode];
  const raw = Math.max(rates.min, rates.base + rates.perKm * Math.max(0, km));
  return {
    low: raw * rates.lowMultiplier,
    high: raw * rates.highMultiplier,
    perVehicle: rates.perVehicle
  };
}

function makeLeg({
  mode,
  from,
  to,
  distanceKm,
  durationMinutes,
  fareKm,
  waitBeforeMinutes = 0,
  support = 'possible',
  detail = ''
}) {
  const fare = estimateFare(mode, fareKm ?? distanceKm);
  return {
    mode,
    from,
    to,
    distanceKm: round(distanceKm),
    durationMinutes: Math.round(durationMinutes),
    fareLow: Math.round(fare.low),
    fareHigh: Math.round(fare.high),
    farePerVehicle: fare.perVehicle,
    waitBeforeMinutes: Math.round(waitBeforeMinutes),
    support,
    detail,
    estimated: true
  };
}

function nightOverlapMinutes(start, end) {
  if (end <= start) return 0;
  const { startHour, endHour } = EST.assumptions.overnightWindow;
  let total = 0;
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (day <= lastDay) {
    const windows = [
      [new Date(day), new Date(day.getTime() + endHour * 60 * 60 * 1000)],
      [new Date(day.getTime() + startHour * 60 * 60 * 1000), new Date(day.getTime() + 24 * 60 * 60 * 1000)]
    ];
    for (const [windowStart, windowEnd] of windows) {
      const overlap = Math.min(end, windowEnd) - Math.max(start, windowStart);
      if (overlap > 0) total += overlap / 60000;
    }
    day.setDate(day.getDate() + 1);
  }
  return Math.round(total);
}

function nominalStart(dateIso) {
  const hour = EST.assumptions.nominalDepartureHour;
  return new Date(`${dateIso}T${String(hour).padStart(2, '0')}:00:00`);
}

function computeBreaks(legs, dateIso) {
  const breaks = [];
  let cursor = nominalStart(dateIso);
  legs.forEach((leg, index) => {
    if (leg.waitBeforeMinutes > 0) {
      const start = new Date(cursor);
      cursor = new Date(cursor.getTime() + leg.waitBeforeMinutes * 60000);
      const end = new Date(cursor);
      const nightMinutes = nightOverlapMinutes(start, end);
      const overnight =
        leg.waitBeforeMinutes >= EST.overnight.minWaitMinutes &&
        (nightMinutes >= 60 || leg.waitBeforeMinutes >= EST.overnight.longWaitMinutes);
      breaks.push({
        afterLegIndex: index - 1,
        place: legs[index - 1]?.to?.name || '',
        nextPlace: leg.from?.name || '',
        waitMinutes: leg.waitBeforeMinutes,
        nightMinutes,
        overnight,
        start: start.toISOString(),
        end: end.toISOString()
      });
    }
    cursor = new Date(cursor.getTime() + leg.durationMinutes * 60000);
  });
  return breaks;
}

function buildStops(legs) {
  const stops = [];
  const seen = new Set();
  for (const leg of legs) {
    for (const point of [leg.from, leg.to]) {
      if (!point) continue;
      const key = `${point.name}|${point.lat.toFixed(3)}|${point.lon.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      stops.push({ name: point.name, lat: point.lat, lon: point.lon });
    }
  }
  return stops;
}

function measureOption(option, travellers) {
  const legs = option.legs;
  let totalMinutes = 0;
  let waitingMinutes = 0;
  let fareLow = 0;
  let fareHigh = 0;
  let distanceKm = 0;

  for (const leg of legs) {
    totalMinutes += leg.waitBeforeMinutes + leg.durationMinutes;
    waitingMinutes += leg.waitBeforeMinutes;
    distanceKm += leg.distanceKm;
    const multiplier = leg.farePerVehicle ? 1 : travellers;
    fareLow += leg.fareLow * multiplier;
    fareHigh += leg.fareHigh * multiplier;
  }

  const breaks = computeBreaks(legs, option.date);
  const nightWaitMinutes = breaks.reduce((sum, item) => sum + item.nightMinutes, 0);
  const changes = Math.max(0, legs.length - 1);

  const comfort =
    legs.reduce((sum, leg) => {
      const hourPenalty = EST.comfort.modeHourPenalties[leg.mode] || 0;
      return (
        sum +
        (EST.comfort.modeScores[leg.mode] || 0) -
        (leg.durationMinutes / 60) * hourPenalty
      );
    }, 0) -
    changes * EST.comfort.changePenalty -
    (waitingMinutes / 60) * EST.comfort.waitPenaltyPerHour -
    (nightWaitMinutes / 60) * EST.comfort.nightWaitPenaltyPerHour +
    (legs.length === 1 ? EST.comfort.directBonus : 0);

  return {
    ...option,
    breaks,
    stops: buildStops(legs),
    categories: [],
    metrics: {
      totalMinutes: Math.round(totalMinutes),
      fareLow: Math.round(fareLow),
      fareHigh: Math.round(fareHigh),
      changes,
      waitingMinutes: Math.round(waitingMinutes),
      nightWaitMinutes,
      distanceKm: round(distanceKm),
      comfortScore: round(comfort, 2)
    }
  };
}

function normalized(value, min, max) {
  if (max === min) return 0;
  return (value - min) / (max - min);
}

function rankAndMark(measured) {
  if (!measured.length) return [];
  const times = measured.map((option) => option.metrics.totalMinutes);
  const fares = measured.map((option) => option.metrics.fareLow);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const minFare = Math.min(...fares);
  const maxFare = Math.max(...fares);

  for (const option of measured) {
    option.metrics.valueScore = round(
      normalized(option.metrics.totalMinutes, minTime, maxTime) * 0.5 +
        normalized(option.metrics.fareLow, minFare, maxFare) * 0.5,
      4
    );
  }

  const mark = (category, option) => {
    if (option && !option.categories.includes(category)) option.categories.push(category);
  };

  const by = (compare) => [...measured].sort(compare)[0];
  mark('Best Value', by((a, b) => a.metrics.valueScore - b.metrics.valueScore));
  mark(
    'Fastest',
    by(
      (a, b) =>
        a.metrics.totalMinutes - b.metrics.totalMinutes ||
        a.metrics.fareLow - b.metrics.fareLow
    )
  );
  mark(
    'Cheapest',
    by(
      (a, b) =>
        a.metrics.fareLow - b.metrics.fareLow ||
        a.metrics.totalMinutes - b.metrics.totalMinutes
    )
  );
  mark(
    'Comfortable',
    by(
      (a, b) =>
        b.metrics.comfortScore - a.metrics.comfortScore ||
        a.metrics.changes - b.metrics.changes ||
        a.metrics.totalMinutes - b.metrics.totalMinutes
    )
  );

  return [...measured].sort(
    (a, b) =>
      a.metrics.valueScore - b.metrics.valueScore ||
      a.metrics.totalMinutes - b.metrics.totalMinutes ||
      a.metrics.fareLow - b.metrics.fareLow
  );
}

function modeSequence(option) {
  return option.legs.map((leg) => leg.mode).join('-');
}

function pruneOptions(options) {
  const groups = new Map();
  for (const option of options) {
    const key = modeSequence(option);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(option);
  }

  const kept = [];
  for (const group of groups.values()) {
    group.sort(
      (a, b) =>
        a.metrics.valueScore - b.metrics.valueScore ||
        a.metrics.totalMinutes - b.metrics.totalMinutes
    );
    kept.push(...group.slice(0, EST.limits.maxPerModeSequence));
  }

  return kept
    .sort(
      (a, b) =>
        a.metrics.valueScore - b.metrics.valueScore ||
        a.metrics.totalMinutes - b.metrics.totalMinutes
    )
    .slice(0, EST.limits.maxOptions);
}

function optionTitle(legs) {
  const parts = [];
  for (const leg of legs) {
    const name = MODE_NAMES[leg.mode] || leg.mode;
    if (parts[parts.length - 1] !== name) parts.push(name);
  }
  if (parts.length === 1 && parts[0] === 'Cab') return 'Cab / drive';
  return parts.join(' + ');
}

async function buildPlan({ from, to, date, travellers }) {
  const origin = { name: from.label, lat: from.lat, lon: from.lon };
  const destination = { name: to.label, lat: to.lat, lon: to.lon };

  const hubSets = {};
  for (const kind of ['airport', 'rail', 'bus']) {
    hubSets[kind] = {
      origin: selectHubs(kind, origin),
      destination: selectHubs(kind, destination)
    };
  }

  const matrices = {};
  for (const kind of Object.keys(hubSets)) {
    const { origin: originHubs, destination: destinationHubs } = hubSets[kind];
    if (!originHubs.length || !destinationHubs.length) continue;
    const matrix = new RoadMatrix();
    matrix.originIndex = matrix.add(origin);
    matrix.destinationIndex = matrix.add(destination);
    matrix.originHubIndices = originHubs.map((hub) => matrix.add(hub));
    matrix.destinationHubIndices = destinationHubs.map((hub) => matrix.add(hub));
    matrices[kind] = { matrix, originHubs, destinationHubs };
  }

  await Promise.all(Object.values(matrices).map(({ matrix }) => matrix.load()));

  const firstMatrix = Object.values(matrices)[0]?.matrix;
  const directRoad = firstMatrix?.between(firstMatrix.originIndex, firstMatrix.destinationIndex) || null;
  const directDriveMinutes = directRoad?.minutes ?? Infinity;

  const rawOptions = [];
  let counter = 0;

  if (directRoad) {
    const leg = makeLeg({
      mode: 'cab',
      from: placeRef(origin),
      to: placeRef(destination),
      distanceKm: directRoad.km,
      durationMinutes: directRoad.minutes,
      support: 'road',
      detail: 'Road distance and driving time from OSRM.'
    });
    rawOptions.push({
      id: `direct-${(counter += 1)}`,
      date,
      title: 'Cab / drive',
      mainMode: 'cab',
      support: 'road',
      supportLabel: SUPPORT_LABELS.road,
      legs: [leg]
    });
  }

  for (const kind of ['airport', 'rail', 'bus']) {
    const bundle = matrices[kind];
    if (!bundle) continue;
    const { matrix, originHubs, destinationHubs } = bundle;
    const settings = EST.hubs[kind];
    const isFlight = kind === 'airport';
    const mode = isFlight ? 'flight' : kind === 'rail' ? 'train' : kind;

    originHubs.forEach((originHub, originHubIndex) => {
      destinationHubs.forEach((destinationHub, destinationHubIndex) => {
        const access = matrix.between(
          matrix.originIndex,
          matrix.originHubIndices[originHubIndex]
        );
        const egress = matrix.between(
          matrix.destinationHubIndices[destinationHubIndex],
          matrix.destinationIndex
        );
        if (!access || !egress) return;
        if (
          access.minutes > settings.accessMaxMinutes ||
          egress.minutes > settings.accessMaxMinutes
        ) {
          return;
        }

        let mainKm;
        let mainMinutes;
        let detail;
        let support = 'possible';

        if (isFlight) {
          mainKm = haversineKm(originHub.lat, originHub.lon, destinationHub.lat, destinationHub.lon);
          if (mainKm < EST.flight.minKm) return;
          mainMinutes = EST.speeds.flightOverheadMinutes + (mainKm / EST.speeds.flightCruiseKmh) * 60;
          support = hasArchivedAirRoute(originHub.iata, destinationHub.iata)
            ? 'archived-direct'
            : 'possible';
          detail = 'Flight time estimated from great-circle distance plus airport time.';
        } else if (kind === 'rail') {
          mainKm = Math.max(
            EST.rail.minKm,
            haversineKm(originHub.lat, originHub.lon, destinationHub.lat, destinationHub.lon) *
              EST.rail.detourFactor
          );
          mainMinutes = (mainKm / EST.speeds.trainKmh) * 60;
          detail = 'Rail distance and time estimated; no live timetable is used.';
        } else {
          const road = matrix.between(
            matrix.originHubIndices[originHubIndex],
            matrix.destinationHubIndices[destinationHubIndex]
          );
          if (!road || road.km < EST.bus.minKm) return;
          mainKm = road.km;
          mainMinutes = (mainKm / EST.speeds.busKmh) * 60;
          detail = 'Bus time estimated from the road distance between hubs.';
        }

        const transferIn =
          kind === 'airport' ? EST.transfers.cabToFlight : kind === 'rail' ? EST.transfers.cabToTrain : EST.transfers.cabToBus;
        const transferOut =
          kind === 'airport' ? EST.transfers.flightToCab : kind === 'rail' ? EST.transfers.trainToCab : EST.transfers.busToCab;

        const legs = [];
        if (access.km >= EST.limits.minCabLegKm) {
          legs.push(
            makeLeg({
              mode: 'cab',
              from: placeRef(origin),
              to: { name: hubDisplayName(originHub), lat: originHub.lat, lon: originHub.lon },
              distanceKm: access.km,
              durationMinutes: access.minutes
            })
          );
        }

        legs.push(
          makeLeg({
            mode,
            from: { name: hubDisplayName(originHub), lat: originHub.lat, lon: originHub.lon },
            to: { name: hubDisplayName(destinationHub), lat: destinationHub.lat, lon: destinationHub.lon },
            distanceKm: mainKm,
            durationMinutes: mainMinutes,
            waitBeforeMinutes: transferIn,
            support,
            detail
          })
        );

        if (egress.km >= EST.limits.minCabLegKm) {
          legs.push(
            makeLeg({
              mode: 'cab',
              from: { name: hubDisplayName(destinationHub), lat: destinationHub.lat, lon: destinationHub.lon },
              to: placeRef(destination),
              distanceKm: egress.km,
              durationMinutes: egress.minutes,
              waitBeforeMinutes: transferOut
            })
          );
        }

        const option = {
          id: `${mode}-${(counter += 1)}`,
          date,
          title: optionTitle(legs),
          mainMode: mode,
          support,
          supportLabel: SUPPORT_LABELS[support],
          legs
        };

        option.metrics = null;
        rawOptions.push(option);
      });
    });
  }

  const measured = rawOptions.map((option) => measureOption(option, travellers));

  const practical = measured.filter((option) => {
    if (option.metrics.totalMinutes > EST.limits.maxOptionMinutes) return false;
    if (option.metrics.changes > EST.limits.maxChanges) return false;
    if (Number.isFinite(directDriveMinutes)) {
      if (option.legs.length > 1 && option.metrics.totalMinutes > directDriveMinutes * EST.limits.directDriveFactor) {
        return false;
      }
    }
    return true;
  });

  const ranked = rankAndMark(pruneOptions(practical));

  return {
    from: { label: from.label, lat: from.lat, lon: from.lon },
    to: { label: to.label, lat: to.lat, lon: to.lon },
    date,
    travellers,
    options: ranked,
    reason: ranked.length ? '' : 'No practical route was found between these places with the available data.'
  };
}

export async function planJourney(input) {
  const key = [
    input.from.lat.toFixed(3),
    input.from.lon.toFixed(3),
    input.to.lat.toFixed(3),
    input.to.lon.toFixed(3),
    input.date,
    input.travellers
  ].join('|');
  return planCache.getOrLoad(key, () => buildPlan(input));
}

export function clearPlanCache() {
  planCache.clear();
}
