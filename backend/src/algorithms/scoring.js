export const PRIORITIES = [
  { id: 'balanced', name: 'Best overall', description: 'Balance price, time, comfort and transfers.' },
  { id: 'cheapest', name: 'Save money', description: 'Lean towards the lowest total fare.' },
  { id: 'fastest', name: 'Save time', description: 'Lean towards the shortest total journey.' },
  { id: 'comfort', name: 'Most comfortable', description: 'Prefer higher-comfort modes and fewer cramped legs.' },
  { id: 'transfers', name: 'Fewest changes', description: 'Avoid changes and long station waits.' }
];

const WEIGHTS = {
  balanced: { cost: 0.38, duration: 0.3, transfers: 0.17, wait: 0.08, comfort: 0.07 },
  cheapest: { cost: 0.72, duration: 0.1, transfers: 0.06, wait: 0.04, comfort: 0.08 },
  fastest: { cost: 0.12, duration: 0.68, transfers: 0.1, wait: 0.08, comfort: 0.02 },
  comfort: { cost: 0.18, duration: 0.18, transfers: 0.12, wait: 0.05, comfort: 0.47 },
  transfers: { cost: 0.22, duration: 0.16, transfers: 0.46, wait: 0.08, comfort: 0.08 }
};

function range(values) {
  const finite = values.filter(Number.isFinite);
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  return { min, max, span: max - min || 1 };
}

function normalize(value, bounds, invert = false) {
  const clamped = Number.isFinite(value) ? value : bounds.max;
  const normalized = (clamped - bounds.min) / bounds.span;
  return invert ? 1 - normalized : normalized;
}

/**
 * Rank journeys with normalized multi-criteria scoring. Lower score is better.
 * Journeys need totalFare, totalDurationMin, transfers, totalWaitMin and comfort (0-10).
 */
export function rankJourneys(journeys, priority = 'balanced') {
  if (!journeys.length) return [];
  const weights = WEIGHTS[priority] || WEIGHTS.balanced;
  const cost = range(journeys.map((j) => j.totalFare));
  const duration = range(journeys.map((j) => j.totalDurationMin));
  const transfers = range(journeys.map((j) => j.transfers));
  const wait = range(journeys.map((j) => j.totalWaitMin || 0));
  const comfort = range(journeys.map((j) => j.comfort ?? 5));

  const scored = journeys.map((journey) => {
    const breakdown = {
      cost: normalize(journey.totalFare, cost),
      duration: normalize(journey.totalDurationMin, duration),
      transfers: normalize(journey.transfers, transfers),
      wait: normalize(journey.totalWaitMin || 0, wait),
      comfort: normalize(journey.comfort ?? 5, comfort, true)
    };
    const score = Object.entries(weights).reduce((sum, [key, weight]) => sum + breakdown[key] * weight, 0);
    return { ...journey, score: Number(score.toFixed(4)), scoreBreakdown: breakdown, priority };
  });

  scored.sort((a, b) => a.score - b.score || a.totalFare - b.totalFare);
  const cheapest = journeys.reduce((best, j) => (j.totalFare < best.totalFare ? j : best), journeys[0]);
  const fastest = journeys.reduce((best, j) => (j.totalDurationMin < best.totalDurationMin ? j : best), journeys[0]);
  const fewest = journeys.reduce((best, j) => (j.transfers < best.transfers ? j : best), journeys[0]);
  const comfiest = journeys.reduce((best, j) => ((j.comfort ?? 0) > (best.comfort ?? 0) ? j : best), journeys[0]);

  return scored.map((journey, index) => {
    const badges = [];
    if (journey.id === cheapest.id) badges.push('Cheapest');
    if (journey.id === fastest.id) badges.push('Fastest');
    if (index === 0) badges.push('Best overall');
    if (journey.id === fewest.id) badges.push('Fewest changes');
    if (journey.id === comfiest.id) badges.push('Most comfortable');
    return { ...journey, rank: index + 1, badges: [...new Set(badges)] };
  });
}

export function sortJourneys(journeys, sort = 'best') {
  const list = [...journeys];
  switch (sort) {
    case 'cheapest':
      return list.sort((a, b) => a.totalFare - b.totalFare);
    case 'fastest':
      return list.sort((a, b) => a.totalDurationMin - b.totalDurationMin);
    case 'comfort':
      return list.sort((a, b) => (b.comfort ?? 0) - (a.comfort ?? 0));
    case 'transfers':
      return list.sort((a, b) => a.transfers - b.transfers || a.totalFare - b.totalFare);
    case 'wait':
      return list.sort((a, b) => (a.totalWaitMin || 0) - (b.totalWaitMin || 0));
    default:
      return list.sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
  }
}

export { WEIGHTS };
