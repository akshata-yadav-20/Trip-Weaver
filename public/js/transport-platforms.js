/**
 * External transport booking platforms, one per mode.
 *
 * These are official platform pages, never guessed search URLs with route
 * parameters. Add a verified deep-link format here only after confirming it.
 */
export const TRANSPORT_PLATFORMS = Object.freeze({
  cab: Object.freeze({ name: 'MakeMyTrip cabs', url: 'https://www.makemytrip.com/cabs/' }),
  bus: Object.freeze({ name: 'RedBus', url: 'https://www.redbus.in/' }),
  train: Object.freeze({ name: 'IRCTC', url: 'https://www.irctc.co.in/' }),
  flight: Object.freeze({ name: 'MakeMyTrip flights', url: 'https://www.makemytrip.com/flights/' })
});

export function platformFor(mode) {
  return TRANSPORT_PLATFORMS[mode] || null;
}
