/**
 * Development checks for the journey planner.
 *
 * These tests use the real Photon and OSRM services, so they need internet
 * access and are polite to the public instances (the clients throttle and
 * cache). MySQL is not required: the HTTP checks mount the real router with a
 * stubbed signed-in user, and a second mount verifies the 401 response.
 *
 * Usage: node server/scripts/test-route-engine.js
 */
import assert from 'node:assert/strict';
import express from 'express';
import routePlannerRoutes from '../routes/route-planner.js';
import { driveRoute } from '../services/osrm.js';
import { searchPlaces } from '../services/photon.js';
import { planJourney } from '../services/route-engine.js';
import { hubCounts, nearestHubs } from '../services/transport-hubs.js';

const failures = [];

async function check(name, fn) {
  const started = Date.now();
  try {
    await fn();
    console.log(`PASS ${name} (${Date.now() - started}ms)`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`FAIL ${name}: ${error.message}`);
  }
}

async function listen(app) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  return { server, base: `http://127.0.0.1:${port}` };
}

function authedApp() {
  const app = express();
  app.use((req, _res, next) => {
    req.user = { id: 1, email: 'test@example.invalid' };
    next();
  });
  app.use('/api/route-planner', routePlannerRoutes);
  app.use((error, _req, res, _next) => {
    res.status(error.status || 500).json({ error: { code: error.code, message: error.message } });
  });
  return app;
}

function anonymousApp() {
  const app = express();
  app.use('/api/route-planner', routePlannerRoutes);
  app.use((error, _req, res, _next) => {
    res.status(error.status || 500).json({ error: { code: error.code, message: error.message } });
  });
  return app;
}

const cases = [
  {
    name: 'village to city',
    from: { label: 'Hampi, Karnataka', lat: 15.336, lon: 76.461 },
    to: { label: 'Bengaluru, Karnataka', lat: 12.9716, lon: 77.5946 }
  },
  {
    name: 'short trip',
    from: { label: 'Delhi', lat: 28.6139, lon: 77.209 },
    to: { label: 'Jaipur, Rajasthan', lat: 26.9124, lon: 75.7873 }
  },
  {
    name: 'long trip',
    from: { label: 'Kochi, Kerala', lat: 9.9312, lon: 76.2673 },
    to: { label: 'Guwahati, Assam', lat: 26.1445, lon: 91.7362 }
  }
];

console.log(`Hub datasets: ${JSON.stringify(hubCounts())}`);

await check('nearest hubs to Hampi', () => {
  const rail = nearestHubs('rail', 15.336, 76.461, { limit: 3, maxKm: 90 });
  assert.ok(rail.length > 0, 'expected nearby railway stations');
  assert.ok(rail[0].distanceKm <= rail[1].distanceKm, 'hubs must be sorted by distance');
});

await check('place search returns only Indian places', async () => {
  const places = await searchPlaces('Hampi', 5);
  assert.ok(places.length > 0, 'expected Hampi results');
  for (const place of places) {
    assert.ok(place.lat >= 6 && place.lat <= 36, `latitude outside India: ${place.lat}`);
    assert.ok(place.lon >= 68 && place.lon <= 98, `longitude outside India: ${place.lon}`);
  }
});

await check('road route has distance, time and geometry', async () => {
  const route = await driveRoute({ lat: 28.6139, lon: 77.209 }, { lat: 26.9124, lon: 75.7873 });
  assert.ok(route.distanceKm > 100, 'expected a real road distance');
  assert.ok(route.durationMin > 60, 'expected a real driving duration');
  assert.ok(route.geometry.length > 1, 'expected geometry for the map');
});

for (const item of cases) {
  await check(`journey plan: ${item.name}`, async () => {
    const plan = await planJourney({ from: item.from, to: item.to, date: '2026-12-20', travellers: 2 });
    assert.ok(plan.options.length > 0, `expected options, got: ${plan.reason}`);
    const categories = new Set(plan.options.flatMap((option) => option.categories));
    for (const category of ['Best Value', 'Fastest', 'Cheapest', 'Comfortable']) {
      assert.ok(categories.has(category), `missing category ${category}`);
    }
    for (const option of plan.options) {
      assert.ok(option.legs.length > 0, 'option must have legs');
      assert.ok(option.metrics.totalMinutes > 0, 'option must have a duration');
      assert.ok(option.metrics.fareHigh >= option.metrics.fareLow, 'fare range must be ordered');
      assert.ok(option.supportLabel, 'option needs a support label');
      for (const leg of option.legs) {
        assert.equal(leg.estimated, true, 'every leg must be marked estimated');
        assert.ok(leg.durationMinutes >= 0 && leg.fareLow > 0, 'leg needs time and fare');
      }
    }
    const nonCab = plan.options.filter((option) => option.legs.some((leg) => leg.mode !== 'cab'));
    for (const option of nonCab) {
      assert.match(option.supportLabel, /check availability/i);
    }
  });
}

await check('HTTP: places endpoint', async () => {
  const { server, base } = await listen(authedApp());
  try {
    const response = await fetch(`${base}/api/route-planner/places?q=Dharamshala&limit=3`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(Array.isArray(body.places) && body.places.length > 0);
  } finally {
    server.close();
  }
});

await check('HTTP: plan endpoint', async () => {
  const { server, base } = await listen(authedApp());
  try {
    const params = new URLSearchParams({
      fromLat: '15.336',
      fromLon: '76.461',
      toLat: '12.9716',
      toLon: '77.5946',
      fromLabel: 'Hampi, Karnataka',
      toLabel: 'Bengaluru, Karnataka',
      date: '2026-12-20',
      travellers: '2'
    });
    const response = await fetch(`${base}/api/route-planner/plan?${params}`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(body.plan.options.length > 0);
  } finally {
    server.close();
  }
});

await check('HTTP: plan rejects a past date', async () => {
  const { server, base } = await listen(authedApp());
  try {
    const params = new URLSearchParams({
      fromLat: '15.336',
      fromLon: '76.461',
      toLat: '12.9716',
      toLon: '77.5946',
      fromLabel: 'Hampi',
      toLabel: 'Bengaluru',
      date: '2020-01-01',
      travellers: '2'
    });
    const response = await fetch(`${base}/api/route-planner/plan?${params}`);
    assert.equal(response.status, 400);
  } finally {
    server.close();
  }
});

await check('HTTP: plan rejects the same place twice', async () => {
  const { server, base } = await listen(authedApp());
  try {
    const params = new URLSearchParams({
      fromLat: '15.336',
      fromLon: '76.461',
      toLat: '15.336',
      toLon: '76.461',
      fromLabel: 'Hampi',
      toLabel: 'Hampi',
      date: '2026-12-20',
      travellers: '2'
    });
    const response = await fetch(`${base}/api/route-planner/plan?${params}`);
    assert.equal(response.status, 400);
  } finally {
    server.close();
  }
});

await check('HTTP: drive geometry endpoint', async () => {
  const { server, base } = await listen(authedApp());
  try {
    const params = new URLSearchParams({
      fromLat: '28.6139',
      fromLon: '77.209',
      toLat: '26.9124',
      toLon: '75.7873'
    });
    const response = await fetch(`${base}/api/route-planner/drive?${params}`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(body.route.geometry.length > 1);
  } finally {
    server.close();
  }
});

await check('HTTP: requires a signed-in session', async () => {
  const { server, base } = await listen(anonymousApp());
  try {
    const response = await fetch(`${base}/api/route-planner/places?q=Hampi`);
    assert.equal(response.status, 401);
  } finally {
    server.close();
  }
});

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log('\nAll journey planner checks passed.');
}
