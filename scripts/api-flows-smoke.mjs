/**
 * Extended API flow checks against a fresh in-process demo app.
 *
 * Covers flows the core smoke suite and browser sweep do not exercise directly:
 * public share lifecycle, calendar export, account export, preference round-trip,
 * notification read state, reviews, price watchlist, group settlement, packing,
 * journal, booking history, partner hand-offs and auth guards.
 *
 * Run: npm run test:flows
 * No server or credentials are required; each run starts from a fresh demo store.
 */
import assert from 'node:assert/strict';
import { createApp } from '../backend/src/app.js';
import { createDemoStore } from '../backend/src/store/demo-store.js';

let pass = 0;
let fail = 0;

const app = await createApp({
  env: { SESSION_SECRET: 'flows-test-secret-at-least-32-characters-long', APP_ENV: 'development' },
  demoStore: await createDemoStore()
});

async function call(path, { method = 'GET', token = null, body } = {}) {
  const headers = {};
  const init = { method, headers };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const pathname = path.startsWith('/api/') ? path : `/api${path}`;
  const response = await app.fetch(new Request(`http://localhost:8787${pathname}`, init));
  const type = response.headers.get('content-type') || '';
  const text = await response.text();
  let data = text;
  if (type.includes('application/json')) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  return { status: response.status, data, text, type, headers: response.headers };
}

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
    pass++;
  } catch (err) {
    console.log(`FAIL ${name}: ${err.message}`);
    fail++;
  }
}

console.log('\nTripWeaver extended API flows\n');

const login = await call('/auth/login', {
  method: 'POST',
  body: { email: 'demo@tripweaver.in', password: 'Demo@1234' }
});
assert.equal(login.status, 200, 'login must succeed');
const token = login.data?.data?.token;
assert.ok(token, 'login must return a token');
console.log('ok   login');
pass++;

let tripId = null;
let shareToken = null;
let alertId = null;

await check('auth/me returns the demo profile', async () => {
  const res = await call('/auth/me', { token });
  assert.equal(res.status, 200);
  assert.equal(res.data.data.user.email, 'demo@tripweaver.in');
});

await check('seeded itinerary has nested days and activities', async () => {
  const list = await call('/itineraries', { token });
  assert.equal(list.status, 200);
  const trips = list.data.data.items || list.data.data;
  assert.ok(Array.isArray(trips) && trips.length > 0, 'at least one itinerary');
  const seeded = trips.find((trip) => trip.id === 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') || trips[0];
  tripId = seeded.id;
  const detail = await call(`/itineraries/${tripId}`, { token });
  assert.equal(detail.status, 200);
  const trip = detail.data.data.itinerary || detail.data.data;
  assert.ok(Array.isArray(trip.days) && trip.days.length >= 1, 'days present');
  const activities = trip.days.reduce((sum, day) => sum + (day.activities?.length || 0), 0);
  assert.ok(activities >= 1, 'activities present');
});

await check('own itinerary ICS export is valid calendar text', async () => {
  const res = await call(`/itineraries/${tripId}/calendar.ics`, { token });
  assert.equal(res.status, 200);
  assert.match(res.type, /text\/calendar/);
  assert.match(res.data, /^BEGIN:VCALENDAR/);
  assert.match(res.data, /SUMMARY:/);
  assert.match(res.data, /END:VCALENDAR/);
});

await check('public share is created and readable signed out', async () => {
  const share = await call(`/itineraries/${tripId}/share`, { method: 'POST', token, body: { enabled: true } });
  assert.equal(share.status, 200);
  assert.equal(share.data.data.shared, true);
  shareToken = share.data.data.shareToken;
  assert.ok(shareToken, 'share token returned');
  const pub = await call(`/share/${shareToken}`);
  assert.equal(pub.status, 200);
  assert.match(JSON.stringify(pub.data), /Long weekend in Rishikesh/i);
});

await check('public shared ICS downloads', async () => {
  const res = await call(`/share/${shareToken}/calendar.ics`);
  assert.equal(res.status, 200);
  assert.match(res.type, /text\/calendar/);
  assert.match(res.data, /^BEGIN:VCALENDAR/);
});

await check('disabling share blocks public access', async () => {
  const off = await call(`/itineraries/${tripId}/share`, { method: 'DELETE', token });
  assert.equal(off.status, 200);
  assert.equal(off.data.data.shared, false);
  const pub = await call(`/share/${shareToken}`);
  assert.equal(pub.status, 404);
  assert.equal(pub.data.error.code, 'NOT_FOUND');
});

await check('data export excludes password material', async () => {
  const res = await call('/profile/export', { token });
  assert.equal(res.status, 200);
  const text = JSON.stringify(res.data);
  assert.match(text, /demo@tripweaver\.in/);
  assert.doesNotMatch(text, /passwordHash|password_hash|pbkdf2\$/i);
});

await check('preferences round-trip and restore', async () => {
  const before = await call('/profile/preferences', { token });
  assert.equal(before.status, 200);
  const prefs = before.data.data;
  const patched = await call('/profile/preferences', {
    method: 'PATCH',
    token,
    body: {
      preferredTransport: prefs.preferredTransport,
      preferredAccommodation: prefs.preferredAccommodation,
      budgetLevel: prefs.budgetLevel,
      travelPace: prefs.travelPace,
      interests: prefs.interests,
      dietary: prefs.dietary
    }
  });
  assert.equal(patched.status, 200);
  const after = await call('/profile/preferences', { token });
  assert.equal(after.data.data.travelPace, prefs.travelPace);
});

await check('notifications expose read state', async () => {
  const res = await call('/profile/notifications', { token });
  assert.equal(res.status, 200);
  const { items, unread } = res.data.data;
  assert.ok(Array.isArray(items));
  assert.equal(typeof unread, 'number');
  const unreadItem = items.find((item) => !item.readAt);
  if (unreadItem) {
    const mark = await call(`/profile/notifications/${unreadItem.id}/read`, { method: 'POST', token });
    assert.equal(mark.status, 200);
    const again = await call('/profile/notifications', { token });
    const updated = again.data.data.items.find((item) => item.id === unreadItem.id);
    assert.ok(updated.readAt, 'readAt set');
  }
});

await check('reviews/mine returns an array', async () => {
  const res = await call('/reviews/mine', { token });
  assert.equal(res.status, 200);
  const items = res.data.data.items || res.data.data;
  assert.ok(Array.isArray(items));
});

await check('price watch states monitoring is unavailable and supports CRUD', async () => {
  const list = await call('/price-alerts', { token });
  assert.equal(list.status, 200);
  assert.equal(list.data.data.capabilities.monitoringActive, false);
  const created = await call('/price-alerts', {
    method: 'POST',
    token,
    body: { label: 'API flow watch', entityType: 'flight', targetPrice: 4200, currency: 'INR' }
  });
  assert.equal(created.status, 200, `create status ${created.status}: ${JSON.stringify(created.data)}`);
  alertId = (created.data.data.alert || created.data.data).id;
  assert.ok(alertId);
  const removed = await call(`/price-alerts/${alertId}`, { method: 'DELETE', token });
  assert.equal(removed.status, 200);
});

await check('group detail includes settlement balances and transfers', async () => {
  const groups = await call('/groups', { token });
  assert.equal(groups.status, 200);
  const items = groups.data.data.items || groups.data.data;
  assert.ok(Array.isArray(items) && items.length > 0);
  const detail = await call(`/groups/${items[0].id}`, { token });
  assert.equal(detail.status, 200);
  const group = detail.data.data.group || detail.data.data;
  assert.ok(Array.isArray(group.settlement?.balances));
  assert.ok(Array.isArray(group.settlement?.transfers));
});

await check('dashboard and packing data load', async () => {
  const dash = await call('/dashboard', { token });
  assert.equal(dash.status, 200);
  const lists = await call('/packing/lists', { token });
  assert.equal(lists.status, 200);
  const items = lists.data.data.items || lists.data.data;
  assert.ok(Array.isArray(items) && items.length > 0);
  const detail = await call(`/packing/lists/${items[0].id}`, { token });
  assert.equal(detail.status, 200);
  const list = detail.data.data.list || detail.data.data;
  assert.ok(Array.isArray(list.items));
});

await check('journal and booking history load', async () => {
  const journal = await call('/journal', { token });
  assert.equal(journal.status, 200);
  assert.ok(Array.isArray(journal.data.data.items || journal.data.data));
  const bookings = await call('/bookings', { token });
  assert.equal(bookings.status, 200);
  assert.ok(Array.isArray(bookings.data.data.redirects));
  assert.ok(Array.isArray(bookings.data.data.confirmations));
});

await check('booking partners are external hand-offs', async () => {
  const res = await call('/booking/partners');
  assert.equal(res.status, 200);
  const text = JSON.stringify(res.data);
  assert.match(text, /isExternal/);
  assert.match(text, /Booking\.com|IRCTC|redBus/);
});

await check('unknown endpoint uses the error envelope', async () => {
  const res = await call('/definitely-not-a-route');
  assert.equal(res.status, 404);
  assert.equal(res.data.success, false);
  assert.equal(res.data.error.code, 'NOT_FOUND');
  assert.ok(res.data.requestId);
});

await check('export requires authentication', async () => {
  const res = await call('/profile/export');
  assert.equal(res.status, 401);
  assert.equal(res.data.error.code, 'AUTH_REQUIRED');
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exitCode = 1;
