/**
 * Minimum connection buffers, in minutes. These are conservative planning
 * assumptions, not guarantees. Exact station/terminal transfer times vary.
 */
export const CONNECTION_BUFFERS = {
  flight: { flight: 120, train: 150, bus: 150, cab: 90, 'self-drive': 90, default: 150 },
  train: { flight: 150, train: 60, bus: 75, cab: 45, 'self-drive': 45, default: 90 },
  bus: { flight: 150, train: 75, bus: 45, cab: 30, 'self-drive': 30, default: 60 },
  cab: { flight: 120, train: 45, bus: 30, cab: 20, 'self-drive': 20, default: 45 },
  'self-drive': { flight: 120, train: 60, bus: 45, cab: 30, default: 60 }
};

export function transferBuffer(previousMode, nextMode) {
  const row = CONNECTION_BUFFERS[previousMode] || {};
  return row[nextMode] ?? row.default ?? 90;
}

/**
 * Decide whether a connection is feasible given arrival and departure minutes
 * relative to the same reference day. Returns the next departure day offset
 * (0 = same day, 1 = next day, etc.) and total wait.
 */
export function evaluateConnection({ arrivalDay = 0, arrivalMin, departureDay = 0, departureMin, previousMode, nextMode, bufferOverride }) {
  const bufferMin = bufferOverride ?? transferBuffer(previousMode, nextMode);
  let waitMin = departureDay * 1440 + departureMin - (arrivalDay * 1440 + arrivalMin);
  let offsetDays = 0;
  while (waitMin < bufferMin) {
    offsetDays += 1;
    waitMin += 1440;
    if (offsetDays > 3) break;
  }
  return {
    feasible: offsetDays <= 3,
    bufferMin,
    offsetDays,
    waitMin,
    adjustedDepartureDay: departureDay + offsetDays,
    reason: offsetDays > 3 ? 'No feasible onward departure within three days.' : null
  };
}

/** Basic guard used before displaying a connection. */
export function isFeasibleConnection(arrivalMin, departureMin, previousMode = 'train', nextMode = 'train') {
  return departureMin - arrivalMin >= transferBuffer(previousMode, nextMode);
}
