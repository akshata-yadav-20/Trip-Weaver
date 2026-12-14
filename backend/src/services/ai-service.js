import { DESTINATION_SUMMARIES, DESTINATION_BY_ID, CITIES, CITY_BY_ID } from '../data/content.js';
import { CATEGORIES } from '../data/reference.js';
import { searchRoutes } from '../algorithms/route-engine.js';
import { formatDuration } from '../algorithms/geo.js';
import { PACKING_TEMPLATES } from '../data/reference.js';

function packingFor(destination) {
  const extra = [];
  if (destination.categories.includes('mountains')) extra.push(...PACKING_TEMPLATES.mountains, ...PACKING_TEMPLATES.cold);
  if (destination.categories.includes('beaches')) extra.push(...PACKING_TEMPLATES.beaches);
  if (destination.categories.some((c) => ['historical', 'cultural', 'religious'].includes(c))) extra.push(...PACKING_TEMPLATES.heritage);
  if (destination.categories.includes('wildlife')) extra.push(...PACKING_TEMPLATES.wildlife);
  if (destination.categories.includes('adventure')) extra.push(...PACKING_TEMPLATES.trekking);
  if (destination.categories.includes('religious')) extra.push(...PACKING_TEMPLATES.religious);
  return [...new Set([...PACKING_TEMPLATES.essential, ...extra])].slice(0, 12);
}
const SLOT_ORDER = ['morning', 'afternoon', 'evening'];
const INTEREST_MAP = [
  { test: /beach|coast|sea|sand|shack/i, category: 'beaches', label: 'beaches' },
  { test: /mountain|himalaya|hill|trek|snow|valley/i, category: 'mountains', label: 'mountains' },
  { test: /fort|palace|heritage|history|historical|architecture|monument/i, category: 'historical', label: 'heritage' },
  { test: /temple|spiritual|yoga|ashram|pilgrim|darshan|religious/i, category: 'spiritual', label: 'spiritual' },
  { test: /wildlife|safari|tiger|national park|sanctuary|jungle/i, category: 'wildlife', label: 'wildlife' },
  { test: /food|eat|cuisine|street food|culinary|thali|cafe|coffee/i, category: 'food', label: 'food' },
  { test: /adventure|raft|paraglid|scuba|trek|hike|bungee/i, category: 'adventure', label: 'adventure' },
  { test: /offbeat|hidden|quiet|less crowded|undiscovered/i, category: 'hidden-gems', label: 'offbeat places' },
  { test: /nature|waterfall|lake|forest|river|backwater/i, category: 'nature', label: 'nature' },
  { test: /city|nightlife|shop|market|culture|museum/i, category: 'cultural', label: 'city culture' }
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function list(items) {
  return items.filter(Boolean).join(', ');
}

function sanitize(text, max = 600) {
  return String(text || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function parseDays(text) {
  const word = text.match(/\b(weekend|week|fortnight)\b/i);
  if (/\bfortnight\b/i.test(text)) return 14;
  if (/\bweek\b/i.test(text) && !/weekend/i.test(text)) return 7;
  if (/\bweekend\b/i.test(text)) return 2;
  const match = text.match(/(\d+)[\s-]*(?:day|days|night|nights)\b/i);
  if (match) return Math.min(10, Math.max(1, Number(match[1])));
  if (word) return 3;
  return 3;
}

function parseMoney(raw) {
  const cleaned = String(raw || '').replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseBudget(text) {
  const patterns = [
    /(?:₹|rs\.?|inr)\s*([\d,.]+)\s*(k|thousand|lakh)?/i,
    /(?:under|below|within|budget of|around|about)\s*([\d,.]+)\s*(k|thousand|lakh)?/i,
    /([\d,.]+)\s*(k|thousand)\b/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    let value = parseMoney(match[1]);
    if (value === null) continue;
    const suffix = (match[2] || '').toLowerCase();
    if (suffix === 'k' || suffix === 'thousand') value *= 1000;
    if (suffix === 'lakh') value *= 100000;
    if (value >= 1500) return Math.round(value);
  }
  return null;
}

function parseTravellers(text) {
  const match = text.match(/(\d+)\s*(?:people|persons|travellers|travelers|adults|friends|of us|pax)\b/i);
  if (match) return Math.min(12, Math.max(1, Number(match[1])));
  if (/\bcouple\b|\bwith my partner\b|\bwife\b|\bhusband\b/i.test(text)) return 2;
  return 2;
}

function parseInterests(text) {
  const found = [];
  for (const entry of INTEREST_MAP) {
    if (entry.test.test(text)) found.push(entry);
  }
  return [...new Map(found.map((entry) => [entry.category, entry])).values()];
}

function findDestination(text) {
  const lower = text.toLowerCase();
  const ordered = [...DESTINATION_SUMMARIES].sort((a, b) => b.name.length - a.name.length);
  return ordered.find((d) => new RegExp(`\\b${d.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lower)) || null;
}

function findOrigin(text, destinationId) {
  const lower = text.toLowerCase();
  const match = text.match(/\bfrom\s+([a-z\s]{2,24})/i);
  const candidates = CITIES.filter((city) => city.id !== destinationId);
  if (match) {
    const phrase = match[1].trim().toLowerCase();
    const byPhrase = candidates
      .filter((city) => phrase.includes(city.name.toLowerCase()))
      .sort((a, b) => b.name.length - a.name.length)[0];
    if (byPhrase) return byPhrase;
  }
  const byName = candidates
    .filter((city) => new RegExp(`\\b${city.name.toLowerCase()}\\b`).test(lower))
    .sort((a, b) => b.name.length - a.name.length)[0];
  return byName || null;
}

function budgetLevelFor(text, amount, days, travellers) {
  if (amount) {
    const perPersonDay = amount / Math.max(1, travellers) / Math.max(1, days);
    if (perPersonDay < 2600) return 'budget';
    if (perPersonDay < 7000) return 'mid';
    return 'comfort';
  }
  if (/shoestring|cheap|budget|backpack|hostel/i.test(text)) return 'budget';
  if (/luxury|luxurious|premium|comfortable|five.star|5.star/i.test(text)) return 'comfort';
  return 'mid';
}

function scoreDestination(destination, interests, budgetLevel, origin) {
  let score = 0;
  for (const interest of interests) {
    if (destination.categories.includes(interest.category)) score += 12;
    else if (interest.category === 'spiritual' && destination.categories.includes('religious')) score += 8;
    else if (interest.category === 'hidden-gems' && destination.offbeat) score += 8;
    else if (interest.category === 'beaches' && destination.categories.includes('coastal')) score += 6;
  }
  if (destination.featured) score += 5;
  if (destination.trending) score += 2;
  if (budgetLevel === 'budget' && destination.budgetFriendly) score += 6;
  if (budgetLevel === 'budget' && destination.dailyBudget.mid > 5000) score -= 6;
  if (budgetLevel === 'comfort' && destination.dailyBudget.comfort < 5000) score -= 3;
  if (!interests.length) score += destination.featured ? 2 : 0;
  if (origin) {
    const oc = CITY_BY_ID[origin.id];
    const dc = CITY_BY_ID[destination.cityId];
    const km = Math.abs(oc.lat - dc.lat) + Math.abs(oc.lng - dc.lng);
    if (km < 6) score += 3;
  }
  return score;
}

function rankDestinations({ interests, budgetLevel, origin, days }) {
  return DESTINATION_SUMMARIES
    .map((destination) => ({
      destination,
      score: scoreDestination(destination, interests, budgetLevel, origin) + (days <= 3 && destination.weekend ? 2 : 0)
    }))
    .sort((a, b) => b.score - a.score || a.destination.name.localeCompare(b.destination.name))
    .slice(0, 5)
    .map((row) => row.destination);
}

function parseEntryCost(entryFee) {
  const text = String(entryFee || '');
  if (/free/i.test(text)) return 0;
  const match = text.match(/(\d{2,5})/);
  if (match) return Number(match[1]);
  if (/ticket/i.test(text)) return 150;
  return 100;
}

function activityFromAttraction(attraction, slot, startTime, dayIndex, extraCost = 0) {
  return {
    timeSlot: slot,
    startTime,
    title: attraction.name,
    description: sanitize(attraction.description, 400),
    category: attraction.category,
    durationMin: slot === 'morning' ? 150 : 120,
    estCost: parseEntryCost(attraction.entryFee) + extraCost,
    location: attraction.name,
    lat: attraction.lat,
    lng: attraction.lng,
    dataStatus: 'CURATED'
  };
}

function addFoodActivity(day, destination, slot, startTime) {
  if (day.activities.some((activity) => activity.category === 'food')) return;
  const offset = (day.dayNumber - 1) % Math.max(1, destination.foods.length);
  const food = destination.foods[offset];
  if (!food) return;
  day.activities.push({
    timeSlot: slot,
    startTime,
    title: `Eat: ${food.name}`,
    description: sanitize(`${food.description} Suggested area: ${food.where}.`, 300),
    category: 'food',
    durationMin: 75,
    estCost: 350,
    location: food.where,
    lat: destination.lat,
    lng: destination.lng,
    dataStatus: 'CURATED'
  });
}

function addTravelActivity(day, { originName, destinationName, mode, cost, durationMin, direction }) {
  day.activities.push({
    timeSlot: 'morning',
    startTime: direction === 'outbound' ? '06:30' : '15:00',
    title: direction === 'outbound' ? `${originName} → ${destinationName}` : `${destinationName} → ${originName}`,
    description: `Illustrative ${mode} corridor of about ${formatDuration(durationMin)}. Booking and live schedules happen with a partner; this is not a confirmed reservation.`,
    category: 'transport',
    durationMin,
    estCost: cost,
    location: direction === 'outbound' ? destinationName : originName,
    dataStatus: 'ESTIMATED'
  });
}

function buildBudget(plan) {
  const { destination, days, travellers, budgetLevel, transportCost, overrides } = plan;
  const perDay = destination.dailyBudget[budgetLevel] || destination.dailyBudget.mid;
  const stayShare = budgetLevel === 'comfort' ? 0.46 : budgetLevel === 'budget' ? 0.32 : 0.4;
  const foodShare = budgetLevel === 'comfort' ? 0.22 : 0.26;
  const activitiesShare = 0.18;
  const transportLocal = Math.round(perDay * 0.08);
  const stay = Math.round(perDay * stayShare) * days;
  const food = Math.round(perDay * foodShare) * days;
  const activities = Math.round(perDay * activitiesShare) * days;
  const misc = Math.round(perDay * 0.06) * days;
  const transport = transportCost || Math.round(perDay * 0.55) * 2;
  const core = (stay + food + activities + misc + transportLocal) * travellers + transport;
  return {
    currency: 'INR',
    travellers,
    days,
    perPersonPerDay: overrides?.perDay || Math.round(perDay),
    transport,
    stay,
    food,
    activities,
    localTransport: transportLocal,
    misc,
    total: Math.round((core + (overrides?.adjustment || 0)) / 100) * 100,
    basis: `Indicative ${budgetLevel} band using curated daily budgets for ${destination.name}. Actual prices depend on season, availability and your choices.`,
    status: 'ESTIMATED'
  };
}

export function buildRuleBasedPlan(input) {
  const prompt = sanitize(input.prompt || input.text || '', 1200);
  const lower = prompt.toLowerCase();
  const interests = parseInterests(lower);
  const days = Math.min(10, Math.max(1, Number(input.days) || parseDays(lower)));
  const travellers = Math.min(12, Math.max(1, Number(input.travellers) || parseTravellers(lower)));
  const budgetAmount = parseBudget(lower);
  const budgetLevel = input.budgetLevel && ['budget', 'mid', 'comfort'].includes(input.budgetLevel)
    ? input.budgetLevel
    : budgetLevelFor(lower, budgetAmount, days, travellers);
  const explicitDestination = findDestination(prompt);
  let origin = findOrigin(prompt, explicitDestination?.id);
  if (input.originId && CITY_BY_ID[input.originId]) origin = CITY_BY_ID[input.originId];
  const destination = explicitDestination || rankDestinations({ interests, budgetLevel, origin, days })[0] || DESTINATION_BY_ID.jaipur;
  const alternatives = rankDestinations({ interests, budgetLevel, origin, days });
  const detail = DESTINATION_BY_ID[destination.id];
  const month = new Date().getMonth() + 1;

  let transport = null;
  if (origin && origin.id !== destination.cityId) {
    try {
      const route = searchRoutes({
        origin: origin.id,
        destination: destination.cityId,
        date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        priority: budgetLevel === 'budget' ? 'cheapest' : budgetLevel === 'comfort' ? 'comfort' : 'balanced',
        maxTransfers: 1,
        limit: 3
      });
      const best = route.options[0];
      if (best) {
        transport = {
          mode: best.modeLabel,
          modes: best.modes,
          fare: best.totalFare,
          durationMin: best.totalDurationMin,
          dataStatus: 'DEMO',
          note: 'Illustrative intercity corridor. Fares and schedules are estimates and must be verified with a booking partner.'
        };
      }
    } catch {
      transport = null;
    }
  }

  const catalog = detail.attractions.filter((attraction) => !attraction.hidden);
  const hidden = detail.attractions.filter((attraction) => attraction.hidden);
  const preferred = interests.length
    ? catalog.filter((attraction) => interests.some((interest) => attraction.category.includes(interest.category) || interest.category.includes(attraction.category)))
    : [];
  const pool = [...preferred, ...catalog, ...hidden].filter((attraction, index, items) => items.findIndex((a) => a.name === attraction.name) === index);
  const used = new Set();
  const nextAttraction = () => {
    const pick = pool.find((attraction) => !used.has(attraction.name));
    if (!pick) return null;
    used.add(pick.name);
    return pick;
  };

  const startDate = input.startDate && /^\d{4}-\d{2}-\d{2}$/.test(input.startDate)
    ? input.startDate
    : new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const addDays = (iso, offset) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
  };

  const planDays = [];
  for (let i = 0; i < days; i += 1) {
    const dayNumber = i + 1;
    const day = {
      dayNumber,
      date: addDays(startDate, i),
      title: '',
      summary: '',
      estimatedCost: 0,
      activities: []
    };
    if (i === 0) {
      day.title = `Arrive in ${destination.name}`;
      day.summary = 'Settle in without over-scheduling. Keep the first afternoon light and close to your stay.';
      if (transport) {
        addTravelActivity(day, {
          originName: CITY_BY_ID[origin.id]?.name || 'Home city',
          destinationName: destination.name,
          mode: transport.mode,
          cost: transport.fare,
          durationMin: transport.durationMin,
          direction: 'outbound'
        });
      }
      const first = nextAttraction();
      if (first) day.activities.push(activityFromAttraction(first, 'afternoon', '14:30', i));
      addFoodActivity(day, detail, 'evening', '19:00');
    } else if (i === days - 1) {
      day.title = 'Last look, then the journey home';
      day.summary = 'Buy what you actually need, keep a buffer for the transfer, and leave room for delays.';
      const last = nextAttraction();
      if (last) day.activities.push(activityFromAttraction(last, 'morning', '08:30', i));
      const market = Array.isArray(detail.shopping) ? detail.shopping[0] : null;
      if (market) {
        day.activities.push({
          timeSlot: 'afternoon',
          startTime: '11:30',
          title: 'Pick up a local memory',
          description: sanitize(`${market}. Fixed-price shops are easier to compare; keep your luggage in mind.`, 240),
          category: 'shopping',
          durationMin: 60,
          estCost: 500,
          location: market,
          dataStatus: 'CURATED'
        });
      }
      addFoodActivity(day, detail, 'afternoon', '13:00');
      if (transport) {
        addTravelActivity(day, {
          originName: CITY_BY_ID[origin.id]?.name || 'Home city',
          destinationName: destination.name,
          mode: transport.mode,
          cost: Math.round(transport.fare * 0.5),
          durationMin: transport.durationMin,
          direction: 'return'
        });
      }
    } else {
      const focus = nextAttraction();
      const second = nextAttraction();
      day.title = focus ? `${focus.name} and around` : `Slow day in ${destination.name}`;
      day.summary = second
        ? 'Two anchor stops with a proper meal between them. The gaps are intentional.'
        : 'One anchor stop and room to wander. Ask locally about closures before you set out.';
      if (focus) day.activities.push(activityFromAttraction(focus, 'morning', '08:30', i));
      addFoodActivity(day, detail, 'afternoon', '13:00');
      if (second) day.activities.push(activityFromAttraction(second, 'afternoon', '15:30', i));
      if (i === 1) {
        const experience = detail.experiences[(i - 1) % Math.max(1, detail.experiences.length)];
        if (experience) {
          day.activities.push({
            timeSlot: 'evening',
            startTime: '18:00',
            title: experience.name,
            description: sanitize(`${experience.description} Book through a licensed operator; this suggestion is not a live availability claim.`, 400),
            category: experience.category || 'experience',
            durationMin: 120,
            estCost: experience.priceFrom || 800,
            location: destination.name,
            dataStatus: 'CURATED'
          });
        }
      } else {
        addFoodActivity(day, detail, 'evening', '19:00');
      }
    }
    day.estimatedCost = day.activities.reduce((sum, activity) => sum + (activity.estCost || 0), 0) + Math.round((destination.dailyBudget[budgetLevel] || 3000) * 0.38);
    day.activities.sort((a, b) => SLOT_ORDER.indexOf(a.timeSlot) - SLOT_ORDER.indexOf(b.timeSlot) || a.startTime.localeCompare(b.startTime));
    planDays.push(day);
  }

  const budget = buildBudget({
    destination: detail,
    days,
    travellers,
    budgetLevel,
    transportCost: transport ? Math.round(transport.fare * 2 * travellers) : 0
  });
  const warnings = [
    'Draft generated by the offline planner from curated destination content — not a live booking or availability feed.',
    'All fares, entry fees and daily budgets are estimates. Verify current prices, timings and closures with official sources.'
  ];
  if (transport) warnings.push('The intercity corridor is illustrative; no specific train number, flight or seat availability is implied.');
  if (month === 6 || month === 7 || month === 8 || month === 9) warnings.push(`Late monsoon can disrupt road and trek plans in many regions. Check weather and local advice before travelling.`);
  if (budgetAmount && budget.total > budgetAmount) {
    warnings.push(`The indicative total (₹${budget.total.toLocaleString('en-IN')}) is above your stated budget. Shorten the trip, switch to budget stays, or travel by train/bus.`);
  }

  return {
    id: `plan-${destination.id}-${days}d-${Math.random().toString(36).slice(2, 8)}`,
    title: `${days}-day ${destination.name} ${interests.length ? `${interests.map((i) => i.label).join(' + ')}` : 'starter'} trip`,
    summary: `A ${days}-day ${budgetLevel === 'comfort' ? 'comfortable' : budgetLevel === 'budget' ? 'budget-conscious' : 'mid-range'} draft for ${travellers} ${travellers === 1 ? 'traveller' : 'travellers'}${origin ? ` from ${origin.name}` : ''}. It mixes ${list(detail.attractions.slice(0, 3).map((a) => a.name))} with slower local time. ${detail.tagline}`,
    destinationId: destination.id,
    destinationName: destination.name,
    stateName: destination.stateName,
    originCity: origin?.id || null,
    originCityName: origin?.name || null,
    startDate,
    days: planDays,
    durationDays: days,
    travellers,
    budgetLevel,
    interests: interests.map((interest) => interest.label),
    budget,
    transport,
    tags: [...new Set([...interests.map((i) => i.label), ...destination.categories.slice(0, 3)])].slice(0, 6),
    whyThisDestination: `${destination.name} scores well for ${interests.length ? interests.map((i) => i.label).join(', ') : 'a first trip'}: ${detail.bestTime.toLowerCase()}, ${detail.recommendedDays[0]}–${detail.recommendedDays[1]} ideal days, and a ${budgetLevel} daily band of about ₹${(detail.dailyBudget[budgetLevel] || detail.dailyBudget.mid).toLocaleString('en-IN')}.`,
    bestTime: detail.bestTime,
    packingHighlights: packingFor(detail),
    tips: [
      ...detail.tips.slice(0, 2),
      ...(Array.isArray(detail.safety) ? detail.safety.slice(0, 2) : []),
      `Best months: ${detail.bestTime}. Check the forecast before locking outdoor plans.`
    ],
    alternatives: alternatives.filter((d) => d.id !== destination.id).slice(0, 4).map((d) => ({
      destinationId: d.id,
      name: d.name,
      stateName: d.stateName,
      tagline: d.tagline,
      heroImage: d.heroImage,
      dailyBudget: d.dailyBudget,
      categories: d.categories,
      reason: `In ${d.stateName}; matches ${d.categories.slice(0, 2).join(' / ')}`
    })),
    warnings,
    dataStatus: 'DEMO',
    source: 'RULE_BASED',
    generatedAt: new Date().toISOString(),
    disclaimer: 'This is a planning draft, not a confirmed booking. TripWeaver does not sell tickets and does not show live availability here.'
  };
}

function normalizeGeminiPlan(raw, fallback) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.days) || !raw.days.length) return null;
  const destination = DESTINATION_BY_ID[raw.destinationId] ? raw.destinationId : fallback.destinationId;
  const detail = DESTINATION_BY_ID[destination];
  const days = raw.days.slice(0, 10).map((day, index) => {
    const activities = Array.isArray(day.activities) ? day.activities.slice(0, 8).map((activity, activityIndex) => ({
      timeSlot: ['morning', 'afternoon', 'evening'].includes(activity.timeSlot) ? activity.timeSlot : SLOT_ORDER[activityIndex % 3],
      startTime: /^\d{2}:\d{2}$/.test(String(activity.startTime || '')) ? activity.startTime : ['08:30', '13:00', '18:00'][activityIndex % 3],
      title: sanitize(activity.title, 140) || `Stop ${activityIndex + 1}`,
      description: sanitize(activity.description, 500),
      category: sanitize(activity.category, 40) || 'sightseeing',
      durationMin: Number.isFinite(activity.durationMin) ? Math.min(600, Math.max(15, Math.round(activity.durationMin))) : 120,
      estCost: Number.isFinite(activity.estCost) ? Math.max(0, Math.min(200000, Math.round(activity.estCost))) : 500,
      location: sanitize(activity.location, 120) || detail.name,
      dataStatus: 'DEMO'
    })).filter((activity) => activity.title) : [];
    return {
      dayNumber: index + 1,
      date: fallback.days[index]?.date || fallback.startDate,
      title: sanitize(day.title, 140) || `Day ${index + 1}`,
      summary: sanitize(day.summary, 350),
      estimatedCost: activities.reduce((sum, activity) => sum + activity.estCost, 0),
      activities
    };
  });
  const budgetRaw = raw.budgetBreakdown || {};
  const budget = {
    ...fallback.budget,
    transport: Number(budgetRaw.transport) || fallback.budget.transport,
    stay: Number(budgetRaw.stay) || fallback.budget.stay,
    food: Number(budgetRaw.food) || fallback.budget.food,
    activities: Number(budgetRaw.activities) || fallback.budget.activities,
    misc: Number(budgetRaw.misc) || fallback.budget.misc
  };
  budget.total = ['transport', 'stay', 'food', 'activities', 'localTransport', 'misc']
    .reduce((sum, key) => sum + (Number(budget[key]) || 0), 0);
  budget.status = 'ESTIMATED';
  return {
    ...fallback,
    title: sanitize(raw.title, 140) || fallback.title,
    summary: sanitize(raw.summary, 700) || fallback.summary,
    destinationId: destination,
    destinationName: detail.name,
    stateName: DESTINATION_BY_ID[destination].stateName,
    days,
    tags: Array.isArray(raw.tags) ? raw.tags.slice(0, 8).map((tag) => sanitize(tag, 30)).filter(Boolean) : fallback.tags,
    packingHighlights: Array.isArray(raw.packingHighlights) ? raw.packingHighlights.slice(0, 12).map((item) => sanitize(item, 60)).filter(Boolean) : fallback.packingHighlights,
    tips: Array.isArray(raw.tips) ? raw.tips.slice(0, 6).map((tip) => sanitize(tip, 260)).filter(Boolean) : fallback.tips,
    warnings: [
      ...fallback.warnings,
      ...(Array.isArray(raw.warnings) ? raw.warnings.slice(0, 4).map((warning) => sanitize(warning, 260)).filter(Boolean) : [])
    ].slice(0, 8),
    budget,
    dataStatus: 'DEMO',
    source: 'GEMINI',
    disclaimer: 'AI-generated planning draft. Names, routes and costs were not verified against live inventories. Confirm with official sources and licensed operators.'
  };
}

export class AiService {
  constructor({ gemini, contentService }) {
    this.gemini = gemini;
    this.content = contentService;
  }

  buildPlannerContext() {
    const candidates = DESTINATION_SUMMARIES.map((d) => ({
      id: d.id,
      name: d.name,
      state: d.stateName,
      categories: d.categories,
      bestTime: d.bestTime,
      dailyBudget: d.dailyBudget,
      days: d.recommendedDays,
      summary: d.tagline
    }));
    return candidates;
  }

  async plan(input) {
    const fallback = buildRuleBasedPlan(input);
    if (!this.gemini?.configured) {
      return { plan: fallback, source: 'RULE_BASED', fallbackReason: 'Gemini is not configured; the deterministic planner was used.' };
    }
    const system = [
      'You are TripWeaver India, a careful Indian travel planner.',
      'Return only JSON matching the provided schema.',
      'Use ONLY destination ids supplied in the candidate list. Do not invent destinations.',
      'Never claim live availability, live prices, confirmed bookings, specific train numbers, flight numbers or hotel inventory.',
      'All costs must be labelled as estimates and in INR for the whole party unless stated.',
      'Respect budget, pace, dietary needs and seasonality. Avoid unsafe or illegal activities.',
      'Keep descriptions practical and specific to the destination. Include local food and realistic travel time.',
      'Use 2-4 activities per day, ordered morning/afternoon/evening.'
    ].join(' ');
    const prompt = [
      `Traveller request: ${sanitize(input.prompt, 1000)}`,
      `Parsed: days=${fallback.durationDays}, travellers=${fallback.travellers}, budgetLevel=${fallback.budgetLevel}, origin=${fallback.originCityName || 'not specified'}, interests=${fallback.interests.join(', ') || 'general'}.`,
      `Recommended destination: ${fallback.destinationId} (${fallback.destinationName}).`,
      `Candidate destinations: ${JSON.stringify(this.buildPlannerContext().slice(0, 40))}`,
      `Draft facts to respect: best time ${fallback.bestTime || 'see destination'}; estimated budget ${JSON.stringify(fallback.budget)}.`,
      'Produce an improved itinerary with the same destination unless the request clearly asks for a different one. Keep all costs plausible and clearly estimated.'
    ].join('\n');
    try {
      const { data } = await this.gemini.plan(prompt, system);
      const merged = normalizeGeminiPlan(data, fallback);
      if (!merged) throw new Error('Gemini plan failed validation');
      return { plan: merged, source: 'GEMINI', fallbackReason: null };
    } catch (error) {
      return {
        plan: fallback,
        source: 'RULE_BASED',
        fallbackReason: `Gemini was unavailable or returned an invalid draft, so the offline planner was used. (${error.message})`
      };
    }
  }

  async assistant({ message, history = [] }) {
    const text = sanitize(message, 700);
    const lower = text.toLowerCase();
    const fallback = this.ruleAssistant(text);
    if (!this.gemini?.configured) return { ...fallback, source: 'RULE_BASED' };

    const system = [
      'You are the TripWeaver India travel assistant inside a planning web app.',
      'Be concise, warm and practical. Use short paragraphs and plain text. No markdown tables.',
      'Never invent live prices, schedules, availability, hotel names or safety guarantees.',
      'If asked for live data, direct the user to the weather, route comparison or booking partner pages in the app.',
      'Do not provide medical, legal or emergency advice beyond directing users to official emergency services.',
      'Only suggest internal links starting with #/. Valid routes include #/explore, #/planner, #/compare, #/routes, #/weather, #/groups, #/packing, #/festivals, #/safety, #/budget, #/my-trips.'
    ].join(' ');
    const conversation = (Array.isArray(history) ? history.slice(-6) : [])
      .map((entry) => `${entry.role === 'assistant' ? 'Assistant' : 'Traveller'}: ${sanitize(entry.content, 400)}`)
      .join('\n');
    const prompt = `${conversation ? `Recent conversation:\n${conversation}\n\n` : ''}Traveller: ${text}\n\nGive a helpful answer and 1-3 internal suggestions.`;
    try {
      const { data } = await this.gemini.assistant(prompt, system);
      const suggestions = (Array.isArray(data.suggestions) ? data.suggestions : [])
        .map((item) => ({ label: sanitize(item.label, 40), href: sanitize(item.href, 80) }))
        .filter((item) => item.label && /^#\//.test(item.href))
        .slice(0, 3);
      return {
        reply: sanitize(data.reply, 1800) || fallback.reply,
        suggestions: suggestions.length ? suggestions : fallback.suggestions,
        safetyNote: sanitize(data.safetyNote, 300) || 'Check official sources for live conditions and emergency information.',
        source: 'GEMINI',
        generatedAt: new Date().toISOString()
      };
    } catch (error) {
      return { ...fallback, source: 'RULE_BASED', fallbackReason: `AI assistant unavailable (${error.message}); a scripted answer was used.` };
    }
  }

  ruleAssistant(text) {
    const lower = text.toLowerCase();
    const suggestions = [];
    let reply = '';
    const push = (label, href) => suggestions.push({ label, href });

    if (/^(hi|hello|hey|namaste)\b/i.test(lower.trim())) {
      reply = 'Namaste. I can help you shortlist a destination, sketch an itinerary, compare how to get there, or explain what is and is not live data on TripWeaver. What kind of trip are you imagining?';
      push('Open the AI planner', '#/planner');
      push('Explore destinations', '#/explore');
    } else if (/weather|rain|monsoon|temperature|forecast/i.test(lower)) {
      reply = 'Live weather comes from Open-Meteo and is shown on the Weather page, normally up to 16 days ahead. Forecast confidence drops beyond about a week. I will not guess a live temperature here. For travel decisions, also check local advisories, especially for mountain roads and coastal areas.';
      push('Check live weather', '#/weather');
    } else if (/safe|safety|emergency|solo|female|women/i.test(lower)) {
      reply = 'For emergencies in India, dial 112. Tourist helpline: 1363. Keep a photo of your ID, share your live location with someone you trust, and avoid unlit isolated areas after dark. No planner can guarantee safety; local advice and your own judgement matter most. The Safety page lists national resources and practical guidance.';
      push('Safety resources', '#/safety');
    } else if (/budget|cost|cheap|money|expense|how much/i.test(lower)) {
      reply = 'A useful starting point is TripWeaver’s curated daily bands: budget roughly ₹1,500–₹3,000, mid-range ₹3,500–₹6,000 and comfort ₹7,500+ per person per day (excluding intercity travel). Actual costs swing with season and availability. Use the Budget tool to enter your own assumptions, or tell me your total budget and number of days and I can draft an estimate.';
      push('Open budget planner', '#/budget');
      push('Plan with a budget', '#/planner');
    } else if (/pack|packing|luggage|what to bring|carry/i.test(lower)) {
      reply = 'Packing depends on terrain and season. Layers, broken-in shoes, a reusable bottle, sunscreen, a power bank, basic medicines and copies of your ID cover most Indian trips. Hill trips need a warm layer even in summer; monsoon trips need dry bags and quick-dry clothing. The Packing tool generates a checklist you can tick off.';
      push('Build a packing list', '#/packing');
    } else if (/route|train|flight|bus|how do i get|travel from|reach/i.test(lower)) {
      reply = 'TripWeaver compares illustrative train, flight, bus, cab and self-drive corridors with estimated fares. It does not show live seats or fares. Use Compare Routes for direct and one-change options, or the Break Journey planner to build a multi-stop trip with connection buffers. Final bookings happen on IRCTC or another partner.';
      push('Compare routes', '#/compare');
      push('Break journey planner', '#/break-journey');
    } else if (/hotel|stay|resort|hostel|homestay|where to sleep/i.test(lower)) {
      reply = 'The stays shown in TripWeaver are demonstration stay styles, not live properties. Rates are indicative and there are no invented star ratings. Use a booking partner link to search real availability for your dates, and read recent guest reviews on that partner.';
      push('Browse stays', '#/hotels');
    } else if (/festival|event|fair|when is/i.test(lower)) {
      reply = 'The festival calendar distinguishes fixed official dates from lunar or seasonal windows. Dates for festivals such as Diwali or Eid change yearly; always confirm with the official organiser or state tourism board before booking travel around them.';
      push('Festival calendar', '#/festivals');
    } else if (/itinerary|plan|days|trip to|visit|suggest|recommend|where should i go/i.test(lower)) {
      const destination = findDestination(text);
      const interests = parseInterests(lower);
      if (destination) {
        reply = `${destination.name} (${destination.stateName}) works well for ${destination.categories.slice(0, 3).join(', ')}. It is usually best ${destination.bestTime.toLowerCase()}, and ${destination.recommendedDays[0]}–${destination.recommendedDays[1]} days is a sensible length. I can build a day-by-day draft with estimated costs if you open the planner. ${destination.tagline}`;
        push(`Plan ${destination.name}`, `#/planner?destination=${destination.id}`);
      } else {
        const picks = rankDestinations({ interests, budgetLevel: budgetLevelFor(lower, parseBudget(lower), parseDays(lower), parseTravellers(lower)), origin: null, days: parseDays(lower) });
        reply = `Based on that, consider ${picks.slice(0, 3).map((d) => `${d.name} (${d.stateName})`).join(', ')}. Tell me how many days you have and where you are starting from, and use the AI planner for a structured draft.`;
        push('Open AI planner', '#/planner');
      }
      push('Explore all destinations', '#/explore');
    } else if (/live|real time|verified|data|accuracy|trust/i.test(lower)) {
      reply = 'TripWeaver labels data plainly. LIVE_VERIFIED means fetched live during your session (for example weather or OSM places). SCHEDULED means published timetable-style data. ESTIMATED means calculated from assumptions. DEMO means illustrative content, including our route corridors and stay styles. We do not claim live inventory or bookings.';
      push('How data is labelled', '#/about');
    } else {
      reply = 'I can help with destination ideas, itinerary drafts, route comparison, budgets, packing and safety. For live weather or map places, use the dedicated tools — those are fetched from external providers. Tell me your origin, dates, budget and interests for a more specific answer.';
      push('Plan a trip', '#/planner');
      push('Explore India', '#/explore');
    }
    return {
      reply,
      suggestions: suggestions.slice(0, 3),
      safetyNote: 'General planning guidance only. Check official sources for live conditions, prices and emergency information.',
      generatedAt: new Date().toISOString()
    };
  }
}
