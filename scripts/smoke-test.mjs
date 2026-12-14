/**
 * End-to-end API smoke test. Runs entirely in-process against the demo store,
 * so it never depends on deployed infrastructure. Network-backed endpoints are
 * checked separately and reported as skipped/failed without blocking the suite.
 */
import { createApp } from '../backend/src/app.js';
import { createDemoStore } from '../backend/src/store/demo-store.js';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failed += 1;
    failures.push(`${name}${extra ? ` — ${extra}` : ''}`);
    console.log(`  FAIL ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const app = await createApp({
  env: { SESSION_SECRET: 'smoke-test-secret-at-least-32-characters-long', APP_ENV: 'development' },
  demoStore: await createDemoStore()
});

async function request(path, { method = 'GET', token = null, body = null, headers = {} } = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== null) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  if (token) init.headers.authorization = `Bearer ${token}`;
  const response = await app.fetch(new Request(`http://localhost:8787${path}`, init));
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status, json, text, headers: response.headers };
}

console.log('\nTripWeaver API smoke test\n');

const health = await request('/api/health');
check('health returns 200', health.status === 200 && health.json?.data?.status === 'ok');
check('health hides secrets', !JSON.stringify(health.json).includes('secret'));

const meta = await request('/api/meta');
check('meta lists data statuses', meta.status === 200 && meta.json.data.dataStatuses.includes('DEMO'));

const destinations = await request('/api/destinations?limit=5');
check('destinations list', destinations.status === 200 && destinations.json.data.items.length === 5);
check('destinations carry image credits', Boolean(destinations.json.data.items[0].heroImageCredit?.credit));

const detail = await request('/api/destinations/rishikesh');
check('destination detail', detail.status === 200 && detail.json.data.name === 'Rishikesh');
check('destination attractions grouped', Array.isArray(detail.json.data.attractions.popular) && Array.isArray(detail.json.data.attractions.hidden));

const login = await request('/api/auth/login', { method: 'POST', body: { email: 'demo@tripweaver.in', password: 'Demo@1234' } });
check('demo login', login.status === 200 && Boolean(login.json.data.token));
const token = login.json?.data?.token;

const badLogin = await request('/api/auth/login', { method: 'POST', body: { email: 'demo@tripweaver.in', password: 'wrong' } });
check('wrong password rejected', badLogin.status === 401);

const me = await request('/api/auth/me', { token });
check('auth me', me.status === 200 && me.json.data.user.email === 'demo@tripweaver.in');

const compare = await request('/api/routes/compare', {
  method: 'POST',
  body: { origin: 'delhi', destination: 'agra', date: '2026-12-20', priority: 'balanced', maxTransfers: 1 }
});
check('route compare', compare.status === 200 && compare.json.data.options.length > 0);
check('route compare labels demo', compare.json.data.meta.dataStatus === 'DEMO');
check('route compare has geometry', Boolean(compare.json.data.options[0].geometry?.segments?.length));

const breakJourney = await request('/api/routes/break-journey', {
  method: 'POST',
  body: { stops: ['delhi', 'jaipur', 'udaipur'], startDate: '2026-12-20', priority: 'balanced', travellers: 2 }
});
check('break journey plans legs', breakJourney.status === 200 && breakJourney.json.data.legs.length === 2);

const createTrip = await request('/api/itineraries', {
  method: 'POST',
  token,
  body: {
    title: 'Smoke test trip',
    destinationId: 'jaipur',
    startDate: '2027-01-10',
    endDate: '2027-01-12',
    travellers: 2,
    budget: 25000,
    originCity: 'delhi',
    days: [
      { title: 'Arrive', date: '2027-01-10', activities: [{ title: 'City palace', category: 'heritage', durationMin: 120, estCost: 500 }] },
      { title: 'Forts', date: '2027-01-11', activities: [{ title: 'Amber Fort', category: 'heritage', durationMin: 180, estCost: 700 }] },
      { title: 'Home', date: '2027-01-12', activities: [] }
    ]
  }
});
check('create itinerary', createTrip.status === 200 && createTrip.json.data.days.length === 3);
const tripId = createTrip.json?.data?.id;

const addExpense = await request(`/api/trips/${tripId}/expenses`, {
  method: 'POST',
  token,
  body: { category: 'food', description: 'Smoke test lunch', amount: 800, kind: 'actual' }
});
check('add expense', addExpense.status === 200 && addExpense.json.data.amount === 800);

const budget = await request(`/api/trips/${tripId}/budget`, { token });
check('trip budget summary', budget.status === 200 && budget.json.data.actual >= 800 && budget.json.data.chart.labels.length > 0);

const share = await request(`/api/itineraries/${tripId}/share`, { method: 'POST', token, body: { enabled: true } });
check('share trip', share.status === 200 && Boolean(share.json.data.shareToken));
const shared = await request(`/api/share/${share.json?.data?.shareToken}`);
check('public shared trip', shared.status === 200 && shared.json.data.itinerary.title === 'Smoke test trip');

const calendar = await request(`/api/itineraries/${tripId}/calendar.ics`, { token });
check('calendar export', calendar.status === 200 && calendar.text.includes('BEGIN:VCALENDAR') && calendar.text.includes('City palace'));

const packing = await request('/api/packing/generate', { method: 'POST', token, body: { destinationId: 'rishikesh', days: 3, season: 'winter', tripType: 'leisure' } });
check('generate packing list', packing.status === 200 && packing.json.data.items.length >= 8);
check('packing list has progress', typeof packing.json.data.progress === 'number');

const groups = await request('/api/groups', { token });
check('group list', groups.status === 200 && groups.json.data.length >= 1);
const groupId = groups.json?.data?.[0]?.id;
const group = await request(`/api/groups/${groupId}`, { token });
check('group detail includes settlement', group.status === 200 && Array.isArray(group.json.data.settlement.balances));
check('group vote results', group.status === 200 && Boolean(group.json.data.voteResults.destination));

const vote = await request(`/api/groups/${groupId}/votes`, { method: 'POST', token, body: { optionType: 'stay', optionId: 'homestay', optionLabel: 'Homestay' } });
check('cast group vote', vote.status === 200 && vote.json.data.currentUserVotes.some((v) => v.optionType === 'stay'));

const ai = await request('/api/ai/plan', { method: 'POST', body: { prompt: '4-day budget trip to Rishikesh from Delhi for two people, rafting and cafes, under 25000' } });
check('AI plan falls back without key', ai.status === 200 && ai.json.data.source === 'RULE_BASED' && ai.json.data.plan.days.length === 4);
check('AI plan marks data as demo', ai.json.data.plan.dataStatus === 'DEMO');

const assistant = await request('/api/ai/assistant', { method: 'POST', body: { message: 'Is it safe to travel solo?' } });
check('assistant responds', assistant.status === 200 && assistant.json.data.reply.includes('112'));

const redirect = await request('/api/booking/redirect', { method: 'POST', body: { partnerId: 'booking', destination: 'Jaipur', checkin: '2027-01-10', checkout: '2027-01-12', adults: 2 } });
check('booking redirect builds partner URL', redirect.status === 200 && redirect.json.data.url.startsWith('https://www.booking.com/'));
check('booking redirect is external', redirect.json.data.dataStatus === 'EXTERNAL');

const review = await request('/api/reviews', { method: 'POST', token, body: { destinationId: 'jaipur', rating: 5, title: 'Lovely test review', body: 'A detailed enough review body for the smoke test.', tripType: 'friends' } });
check('create review', review.status === 200 && review.json.data.review.rating === 5);
const reviews = await request('/api/destinations/jaipur/reviews');
check('list reviews with summary', reviews.status === 200 && reviews.json.data.summary.count >= 1);

const dashboard = await request('/api/dashboard', { token });
check('dashboard aggregates', dashboard.status === 200 && dashboard.json.data.stats.totalTrips >= 1);

const unauthorized = await request('/api/itineraries');
check('private routes reject anonymous', unauthorized.status === 401);

const badRoute = await request('/api/routes/search', { method: 'POST', body: { origin: 'atlantis', destination: 'agra', date: '2026-12-20' } });
check('invalid city rejected', badRoute.status === 400 && badRoute.json.error.code === 'VALIDATION_ERROR');

const notFound = await request('/api/nope');
check('unknown endpoint 404', notFound.status === 404);

console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
if (failed) {
  console.log('Failures:');
  failures.forEach((failure) => console.log(` - ${failure}`));
  process.exit(1);
}
