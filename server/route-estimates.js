/**
 * Every assumed speed, fare rate, transfer allowance and pruning threshold
 * used by the journey planner lives in this file.
 *
 * These are planning estimates for India, not live schedules or prices.
 * OSRM provides real road distances and driving times; everything else here
 * is an assumption and is labelled "Estimated" in the interface.
 */
export const ROUTE_ESTIMATES = Object.freeze({
  assumptions: Object.freeze({
    // Only used to place estimated legs on a clock for overnight hints.
    nominalDepartureHour: 8,
    overnightWindow: Object.freeze({ startHour: 22, endHour: 6 })
  }),

  hubs: Object.freeze({
    airport: Object.freeze({ maxKm: 160, candidates: 3, accessMaxMinutes: 240 }),
    rail: Object.freeze({ maxKm: 90, candidates: 3, accessMaxMinutes: 180 }),
    bus: Object.freeze({ maxKm: 70, candidates: 3, accessMaxMinutes: 150 })
  }),

  transfers: Object.freeze({
    cabToFlight: 90,
    flightToCab: 30,
    cabToTrain: 30,
    trainToCab: 15,
    cabToBus: 20,
    busToCab: 15,
    minTransferMinutes: 15
  }),

  speeds: Object.freeze({
    trainKmh: 55,
    busKmh: 38,
    flightCruiseKmh: 750,
    flightOverheadMinutes: 45
  }),

  fares: Object.freeze({
    // Per-vehicle fares for cabs; per-person fares for scheduled transport.
    cab: Object.freeze({
      base: 250,
      perKm: 14,
      min: 350,
      lowMultiplier: 0.8,
      highMultiplier: 1.2,
      perVehicle: true
    }),
    train: Object.freeze({
      base: 30,
      perKm: 0.6,
      min: 60,
      lowMultiplier: 1,
      highMultiplier: 2.2,
      perVehicle: false
    }),
    bus: Object.freeze({
      base: 20,
      perKm: 0.9,
      min: 50,
      lowMultiplier: 0.75,
      highMultiplier: 1.25,
      perVehicle: false
    }),
    flight: Object.freeze({
      base: 1500,
      perKm: 3.2,
      min: 2500,
      lowMultiplier: 0.65,
      highMultiplier: 1.35,
      perVehicle: false
    })
  }),

  rail: Object.freeze({
    // Straight-line distance is shorter than the rail alignment.
    detourFactor: 1.25,
    minKm: 5
  }),

  flight: Object.freeze({
    minKm: 150
  }),

  bus: Object.freeze({
    minKm: 5
  }),

  limits: Object.freeze({
    maxChanges: 4,
    maxOptions: 12,
    maxPerModeSequence: 2,
    maxOptionMinutes: 72 * 60,
    // Drop options far slower than simply driving the whole way.
    directDriveFactor: 2.5,
    minCabLegKm: 1
  }),

  comfort: Object.freeze({
    modeScores: Object.freeze({ flight: 3, train: 1, cab: 0, bus: -2 }),
    modeHourPenalties: Object.freeze({ cab: 0.15, bus: 0.05 }),
    changePenalty: 2.5,
    waitPenaltyPerHour: 0.3,
    nightWaitPenaltyPerHour: 0.6,
    directBonus: 1.5
  }),

  overnight: Object.freeze({
    minWaitMinutes: 180,
    longWaitMinutes: 300
  })
});
