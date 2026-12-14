#!/usr/bin/env node
/**
 * TripWeaver browser smoke test.
 *
 * Launches a locally installed Chrome/Edge in headless mode, drives the SPA
 * through every route with the DevTools Protocol, and reports uncaught errors,
 * failed requests and empty/error pages. No browser automation dependency.
 *
 * Usage:
 *   node scripts/browser-smoke.mjs                 # all routes
 *   node scripts/browser-smoke.mjs / /explore      # selected routes
 *   set BASE_URL=http://localhost:8787
 *   set CHROME_PATH=C:\path\to\chrome.exe
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = (process.env.BASE_URL || 'http://localhost:8787').replace(/\/$/, '');
const HEADED = process.env.HEADED === '1' || process.argv.includes('--headed');
const VERBOSE = process.env.VERBOSE === '1' || process.argv.includes('--verbose');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((path) => existsSync(path));
if (!CHROME) {
  console.error('No Chrome/Edge found. Set CHROME_PATH to a Chromium browser executable.');
  process.exit(2);
}

const PUBLIC_ROUTES = [
  ['/', 'woven'],
  ['/explore', 'Explore'],
  ['/destination/rishikesh', 'Rishikesh'],
  ['/routes', 'Compare'],
  ['/planner', 'Plan'],
  ['/budget', 'budget'],
  ['/hotels', 'stay'],
  ['/food', 'Menus are guides'],
  ['/festivals', 'festival'],
  ['/hidden-gems', 'Hidden'],
  ['/experiences', 'Experiences'],
  ['/weather', 'Weather'],
  ['/safety', 'Safety'],
  ['/road-trip', 'road'],
  ['/about', 'About'],
  ['/login', 'Sign in'],
  ['/register', 'Create'],
  ['/404-not-a-page', 'not found']
];

const AUTH_ROUTES = [
  ['/dashboard', 'Dashboard'],
  ['/trips', 'Trips'],
  ['/itinerary/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Rishikesh'],
  ['/groups', 'Group'],
  ['/groups/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Vote together'],
  ['/bookings', 'Booking'],
  ['/journal', 'Journal'],
  ['/packing', 'PACK FOR THE TERRAIN'],
  ['/deals', 'Watchlist'],
  ['/assistant', 'Assistant'],
  ['/profile', 'Profile'],
  ['/profile/preferences', 'travel style']
];

const ADMIN_ROUTES = [['/admin', 'Admin']];

const extraRoutes = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const selected = extraRoutes.length
  ? extraRoutes.map((route) => [route, null])
  : [...PUBLIC_ROUTES, ...AUTH_ROUTES, ...ADMIN_ROUTES];

const profileDir = mkdtempSync(join(tmpdir(), 'tw-browser-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-component-update',
  '--window-size=1440,1000',
  '--remote-debugging-port=0',
  `--user-data-dir=${profileDir}`,
  'about:blank'
], { stdio: 'ignore' });

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

function cleanup() {
  try { chrome.kill(); } catch { /* ignore */ }
  try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* ignore */ }
}
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(130); });

async function waitFor(fn, { timeout = 20000, interval = 150, label = 'condition' } = {}) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const value = await fn();
      if (value) return value;
    } catch { /* keep waiting */ }
    await sleep(interval);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function findTopTarget() {
  const portFile = join(profileDir, 'DevToolsActivePort');
  await waitFor(() => existsSync(portFile), { label: 'Chrome DevTools port' });
  const [port] = readFileSync(portFile, 'utf8').split(/\r?\n/);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((target) => target.type === 'page');
  if (!page) throw new Error('No page target found');
  return page;
}

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      for (const handler of this.handlers.get(message.method) || []) {
        try { handler(message.params); } catch { /* ignore handler errors */ }
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(handler);
  }

  close() {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

const target = await findTopTarget();
const cdp = new Cdp(target.webSocketDebuggerUrl);
await cdp.ready;

const problems = [];
const consoleEvents = [];
const networkEvents = [];

cdp.on('Network.responseReceived', ({ response, type }) => {
  if (!response.url.includes('/api/')) return;
  networkEvents.push(`${response.status} ${type} ${response.url.replace(BASE, '')}`);
});
cdp.on('Network.requestWillBeSent', ({ request }) => {
  if (!request.url.includes('/api/')) return;
  networkEvents.push(`-> ${request.method} ${request.url.replace(BASE, '')}`);
});

cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
  const description = exceptionDetails.exception?.description || exceptionDetails.text || 'Uncaught exception';
  problems.push(`exception: ${description.split('\n')[0]}`);
});
cdp.on('Runtime.consoleAPICalled', ({ type, args }) => {
  if (type !== 'error' && type !== 'warning') return;
  const text = args.map((arg) => arg.value ?? arg.description ?? '').join(' ');
  consoleEvents.push(`${type}: ${text}`);
  if (type === 'error') problems.push(`console.error: ${text.slice(0, 240)}`);
});
cdp.on('Log.entryAdded', ({ entry }) => {
  if (entry.level === 'error') {
    consoleEvents.push(`log: ${entry.text}`);
    problems.push(`log.error: ${entry.text.slice(0, 240)}`);
  }
});
cdp.on('Network.loadingFailed', ({ type, errorText, canceled }) => {
  if (canceled || errorText === 'net::ERR_ABORTED') return;
  if (type === 'Image' || type === 'Media') return;
  problems.push(`network(${type}): ${errorText}`);
});

await cdp.send('Runtime.enable');
await cdp.send('Page.enable');
await cdp.send('Log.enable');
await cdp.send('Network.enable');
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

async function evaluate(expression, { awaitPromise = true } = {}) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true,
    userGesture: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result?.value;
}

async function click(selector) {
  const clicked = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    el.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Missing element ${selector}`);
}

async function setField(selector, value, eventName = 'input') {
  const changed = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event(${JSON.stringify(eventName)}, { bubbles: true }));
    return true;
  })()`);
  if (!changed) throw new Error(`Missing field ${selector}`);
}

async function waitForExpr(expression, label, timeout = 12000) {
  return waitFor(async () => evaluate(expression), { timeout, label });
}

async function closeModals() {
  try {
    await evaluate(`(() => {
      document.querySelectorAll('.modal-close, .modal-foot [data-close], .modal-foot [data-modal-close]').forEach((button) => button.click());
      return true;
    })()`);
  } catch { /* ignore */ }
  await sleep(250);
}

async function waitForApp() {
  await waitFor(async () => {
    const state = await evaluate(`(() => ({
      ready: Boolean(window.__tripweaver),
      boot: Boolean(document.querySelector('.boot-screen')),
      app: (document.getElementById('app')?.innerText || '').trim().length
    }))()`);
    return state.ready && !state.boot && state.app > 60;
  }, { timeout: 15000, label: 'app boot' });
}

async function go(path, expectedPath = path.split('?')[0]) {
  problems.length = 0;
  consoleEvents.length = 0;
  networkEvents.length = 0;
  const current = await evaluate('location.hash');
  const currentFull = current.replace(/^#/, '') || '/';
  if (currentFull !== path) {
    await evaluate(`window.__tripweaver.navigate(${JSON.stringify(path)})`);
  }
  await waitFor(async () => {
    const state = await evaluate(`(() => ({
      hash: location.hash,
      route: document.getElementById('app')?.dataset.route || '',
      loading: Boolean(document.querySelector('#app .loading-inline')),
      boot: Boolean(document.querySelector('.boot-screen')),
      app: (document.getElementById('app')?.innerText || '').trim().length
    }))()`);
    return state.route === expectedPath && !state.loading && !state.boot && state.app > 60;
  }, { timeout: 15000, label: `route ${path}` }).catch(() => {});
  await sleep(350);
  const info = await evaluate(`(() => {
    const app = document.getElementById('app');
    const text = (app?.innerText || '').trim();
    return {
      hash: location.hash,
      title: document.title,
      text: text.slice(0, 500),
      length: text.length,
      error: Boolean(app?.querySelector('.error-state')),
      loader: Boolean(app?.querySelector('.loading-inline')),
      notFound: /page not found|not a tripweaver route/i.test(text),
      maps: app?.querySelectorAll('.leaflet-container').length || 0,
      canvases: app?.querySelectorAll('canvas').length || 0,
      loaders: [...(app?.querySelectorAll('.loading-inline') || [])].map((el) => (el.parentElement?.className || '') + ' :: ' + (el.innerText || '').trim())
    };
  })()`);
  return { info, problems: [...problems], consoleEvents: [...consoleEvents], networkEvents: [...networkEvents] };
}

function routeSlug(path) {
  return path === '/' ? '/' : path;
}
try {
  await cdp.send('Page.navigate', { url: `${BASE}/#/` });
  await waitForApp();
  console.log(`Browser smoke: ${CHROME}`);
  console.log(`Base: ${BASE}\n`);

  const results = [];
  let loggedIn = false;

  for (const [path, expected] of selected) {
    const needsAuth = AUTH_ROUTES.some(([route]) => route === path);
    const needsAdmin = ADMIN_ROUTES.some(([route]) => route === path);

    if (needsAuth && !loggedIn) {
      await evaluate(`window.__tripweaver.store.login('demo@tripweaver.in', 'Demo@1234').then(() => true)`);
      loggedIn = true;
      await sleep(300);
    }
    if (needsAdmin) {
      await evaluate(`window.__tripweaver.store.logout().then(() => window.__tripweaver.store.login('admin@tripweaver.in', 'Admin@1234')).then(() => true)`);
      loggedIn = true;
      await sleep(300);
    }

    const { info, problems: routeProblems, networkEvents: routeNetwork } = await go(path);
    let status = 'OK';
    if (info.error) status = 'ERROR_STATE';
    else if (info.notFound && !path.includes('404')) status = 'NOT_FOUND';
    else if (info.length < 80) status = 'EMPTY';
    else if (info.loader) status = 'STUCK_LOADER';
    else if (expected && !info.text.toLowerCase().includes(expected.toLowerCase())) status = 'MISSING_CONTENT';
    if (routeProblems.length) status = status === 'OK' ? 'JS_ERROR' : status;

    results.push({ path, status, info, problems: routeProblems, expected });
    const icon = status === 'OK' ? 'ok  ' : 'FAIL';
    console.log(`${icon} ${path.padEnd(48)} ${info.title}${expected && status === 'MISSING_CONTENT' ? ` [expected "${expected}"]` : ''}`);
    if (VERBOSE || (status !== 'OK' && routeProblems.length)) {
      for (const problem of routeProblems) console.log(`     - ${problem}`);
      if (status !== 'OK' && info.text) console.log(`     page: ${info.text.replace(/\s+/g, ' ').slice(0, 220)}`);
    }
    if (status !== 'OK' && info.loaders?.length) {
      for (const loader of info.loaders) console.log(`     loader: ${loader}`);
    }
    if (status !== 'OK' && VERBOSE) {
      for (const entry of routeNetwork) console.log(`     net: ${entry}`);
    }
  }

  /* Auth guard: a signed-out visitor is redirected to login. */
  await evaluate('window.__tripweaver.store.logout().then(() => true)');
  await sleep(200);
  const guard = await go('/trips', '/login');
  const guardOk = guard.info.hash.includes('/login');
  console.log(`${guardOk ? 'ok  ' : 'FAIL'} ${'/trips while signed out'.padEnd(48)} ${guard.info.hash}`);
  results.push({ path: '/trips (guard)', status: guardOk ? 'OK' : 'FAIL', info: guard.info, problems: guard.problems });

  /* ------------------------------------------------------------------ */
  /* Interaction checks                                                  */
  /* ------------------------------------------------------------------ */

  const interactionResults = [];
  const ONLY = (process.env.SMOKE_ONLY || '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
  if (ONLY.length) {
    await evaluate(`window.__tripweaver.store.login('demo@tripweaver.in', 'Demo@1234').then(() => true)`);
    await sleep(300);
  }
  const interaction = async (name, fn) => {
    if (ONLY.length && !ONLY.some((item) => name.toLowerCase().includes(item))) return;
    problems.length = 0;
    consoleEvents.length = 0;
    try {
      await fn();
      interactionResults.push({ name, status: 'OK' });
      console.log(`ok   ${name}`);
    } catch (error) {
      interactionResults.push({ name, status: 'FAIL', detail: error.message });
      console.log(`FAIL ${name} — ${error.message}`);
      const debug = await evaluate(`(() => ({
        hash: location.hash,
        route: document.getElementById('app')?.dataset.route || '',
        text: (document.getElementById('app')?.innerText || '').slice(0, 300),
        alertError: document.querySelector('#alert-error')?.textContent || '',
        alerts: [...document.querySelectorAll('.alert-card h3')].map((node) => node.innerText),
        html: (document.getElementById('app')?.innerHTML || '').slice(0, 300)
      }))()`).catch(() => null);
      if (debug) console.log(`     page: ${JSON.stringify(debug)}`);
      if (problems.length) for (const problem of problems.slice(0, 3)) console.log(`     - ${problem}`);
      await closeModals();
    }
  };

  await interaction('theme toggle', async () => {
    await go('/');
    const before = await evaluate('document.documentElement.dataset.theme');
    await click('#theme-toggle');
    await waitForExpr(`document.documentElement.dataset.theme !== ${JSON.stringify(before)}`, 'theme change');
    await click('#theme-toggle');
    await waitForExpr(`document.documentElement.dataset.theme === ${JSON.stringify(before)}`, 'theme restore');
  });

  await interaction('global search opens a destination', async () => {
    await click('#header-search');
    await waitForExpr('Boolean(document.querySelector("#global-search-input"))', 'search modal');
    await setField('#global-search-input', 'Rishikesh');
    await waitForExpr('document.querySelectorAll("#global-search-results .search-result").length > 0', 'search results', 15000);
    const href = await evaluate(`(() => {
      const links = [...document.querySelectorAll('#global-search-results .search-result')];
      const destination = links.find((link) => (link.getAttribute('href') || '').includes('/destination/'));
      return (destination || links[0])?.getAttribute('href') || '';
    })()`);
    if (!href) throw new Error('Search returned no links');
    await evaluate(`(() => {
      const link = [...document.querySelectorAll('#global-search-results .search-result')].find((item) => item.getAttribute('href') === ${JSON.stringify(href)});
      if (!link) return false;
      link.click();
      return true;
    })()`);
    await waitForExpr(`location.hash === ${JSON.stringify(href)}`, 'search navigation', 12000);
  });

  await interaction('login redirects to the requested page', async () => {
    await go('/login?next=%2Ftrips', '/login');
    await setField('#login-email', 'demo@tripweaver.in');
    await setField('#login-password', 'Demo@1234');
    await click('#login-form button[type="submit"]');
    await waitForExpr('document.getElementById("app")?.dataset.route === "/trips"', 'login redirect', 15000);
    const hash = await evaluate('location.hash');
    if (hash !== '#/trips') throw new Error(`Expected #/trips, got ${hash}`);
  });

  await interaction('home search compares a journey', async () => {
    await go('/');
    await setField('#home-route-search input[name="origin"]', 'delhi', 'change');
    await setField('#home-route-search input[name="destination"]', 'rishikesh', 'change');
    await click('#home-route-search button[type="submit"]');
    await waitForExpr('document.getElementById("app")?.dataset.route === "/routes"', 'home search navigation', 15000);
    await waitForExpr('Boolean(document.querySelector("#route-results .route-list, #route-results .empty-state"))', 'route results', 15000);
    const text = await evaluate('document.getElementById("route-results")?.innerText || ""');
    if (!/Delhi/i.test(text) || !/Rishikesh/i.test(text)) throw new Error('Route results did not show Delhi → Rishikesh');
  });

  await interaction('offbeat destination maps to its gateway city', async () => {
    await go('/routes?origin=delhi&destination=spiti&autorun=1', '/routes');
    await waitForExpr('Boolean(document.querySelector("#route-results .route-list, #route-results .empty-state"))', 'Spiti route results', 15000);
    const text = await evaluate('document.getElementById("route-results")?.innerText || ""');
    if (!/Kaza|Spiti/i.test(text)) throw new Error('Spiti did not resolve to the Kaza corridor');
  });

  await interaction('planner drafts and saves a trip', async () => {
    await go('/planner');
    await setField('#planner-prompt', 'Four slow days in Rishikesh for two, cafes and river walks, under 30000.');
    await click('#planner-form button[type="submit"]');
    await waitForExpr('Boolean(document.querySelector(".plan-header"))', 'planner result', 20000);
    const planText = await evaluate('document.getElementById("app")?.innerText || ""');
    if (!/Rishikesh/i.test(planText)) throw new Error('Planner draft is missing the destination');
    await click('#save-plan');
    await waitForExpr('document.getElementById("app")?.dataset.route?.startsWith("/itinerary/")', 'saved itinerary', 15000);
    const hash = await evaluate('location.hash');
    if (!/^#\/itinerary\//.test(hash)) throw new Error(`Unexpected saved route ${hash}`);
  });

  await interaction('itinerary budget, packing and share tabs', async () => {
    await click('[data-tab="budget"]');
    await waitForExpr('Boolean(document.querySelector("#expense-chart"))', 'budget chart', 12000);
    const canvas = await evaluate('Boolean(document.querySelector("#expense-chart"))');
    if (!canvas) throw new Error('Budget chart did not render');
    await click('[data-tab="packing"]');
    await waitForExpr('Boolean(document.querySelector("#packing-panel .check-item, #generate-packing"))', 'packing tab', 12000);
    if (await evaluate('Boolean(document.querySelector("#generate-packing"))')) {
      await click('#generate-packing');
      await waitForExpr('Boolean(document.querySelector("#packing-panel .check-item"))', 'generated packing list', 12000);
    }
    const wasChecked = await evaluate('document.querySelector("[data-toggle-pack]")?.checked ?? false');
    await click('[data-toggle-pack]');
    await waitForExpr(`Boolean(document.querySelector('[data-toggle-pack]')) && document.querySelector('[data-toggle-pack]').checked !== ${wasChecked}`, 'packing toggle', 12000);
    await click('[data-tab="plan"]');
    await click('#share-trip');
    await waitForExpr('Boolean(document.querySelector("#share-toggle"))', 'share modal', 8000);
    await click('#share-toggle');
    await waitForExpr('Boolean(document.querySelector("#share-link")?.value.includes("/shared/"))', 'share link generated', 12000);
    await closeModals();
  });

  await interaction('hotel filters update results', async () => {
    await go('/hotels');
    await waitForExpr('document.querySelectorAll("#hotel-results .card").length > 0', 'hotel results', 15000);
    const before = await evaluate('document.getElementById("hotel-results")?.innerText || ""');
    await setField('#hotel-type', 'heritage', 'change');
    await waitForExpr('document.querySelectorAll("#hotel-results .card").length > 0', 'filtered hotel results', 15000);
    const after = await evaluate('document.getElementById("hotel-results")?.innerText || ""');
    if (before === after) throw new Error('Hotel filter did not change the result set');
  });

  await interaction('group vote and shared expense', async () => {
    await go('/groups/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    await waitForExpr('document.querySelectorAll(".vote-btn").length > 0', 'group votes', 12000);
    await click('.vote-btn');
    await waitForExpr('Boolean(document.querySelector("#save-vote"))', 'vote modal', 8000);
    await click('#save-vote');
    await waitForExpr('!document.querySelector("#save-vote")', 'vote saved', 12000);
    await click('#add-expense');
    await waitForExpr('Boolean(document.querySelector("#expense-form"))', 'expense modal', 8000);
    await setField('#exp-desc', 'Interaction test dinner');
    await setField('#exp-amount', '450');
    await click('#save-expense');
    await waitForExpr('!document.querySelector("#expense-form")', 'expense saved', 12000);
    const text = await evaluate('document.getElementById("app")?.innerText || ""');
    if (!/Interaction test dinner/.test(text)) throw new Error('Shared expense was not added');
  });

  await interaction('assistant answers a question', async () => {
    await go('/assistant');
    await setField('#chat-input', 'What does ESTIMATED mean?');
    await click('#chat-form button[type="submit"]');
    await waitForExpr('document.querySelectorAll("#chat-shell .chat-bubble, #chat-shell .message, #chat-shell .chat-msg").length >= 2', 'assistant reply', 20000);
    const text = await evaluate('document.getElementById("chat-shell")?.innerText || ""');
    if (!/ESTIMATED|estimated|label/i.test(text)) throw new Error('Assistant reply did not mention the label');
  });

  await interaction('explore filters to a destination', async () => {
    await go('/explore');
    await waitForExpr('document.querySelectorAll("#explore-results .card").length > 0', 'explore results', 15000);
    await setField('#explore-q', 'Goa');
    await click('#explore-filters button[type="submit"]');
    await waitForExpr('!/loading/i.test(document.querySelector("#explore-count")?.innerText || "") && /Goa/i.test(document.querySelector("#explore-results")?.innerText || "")', 'filtered explore results', 15000);
  });

  await interaction('destination save toggles', async () => {
    await go('/destination/rishikesh');
    const before = await evaluate('document.querySelector("#save-destination")?.getAttribute("aria-pressed")');
    const expected = before === 'true' ? 'false' : 'true';
    await click('#save-destination');
    await waitForExpr(`document.querySelector('#save-destination')?.getAttribute('aria-pressed') === ${JSON.stringify(expected)}`, 'save toggle', 12000);
  });

  await interaction('weather searches a place', async () => {
    await go('/weather');
    await waitForExpr('Boolean(document.querySelector("#weather-host"))', 'weather host', 10000);
    await setField('#weather-q', 'Jaipur');
    await click('#weather-form button[type="submit"]');
    await waitForExpr('/Jaipur/i.test(document.querySelector("#weather-host")?.innerText || "")', 'Jaipur forecast', 30000);
  });

  await interaction('food filters by destination', async () => {
    await go('/food');
    await waitForExpr('document.querySelectorAll("#food-results .food-card").length > 0', 'food results', 15000);
    const before = await evaluate('document.querySelectorAll("#food-results .food-card").length');
    await setField('#food-destination', 'goa', 'change');
    await waitForExpr('!/loading/i.test(document.querySelector("#food-count")?.innerText || "") && document.querySelectorAll("#food-results .food-card").length > 0', 'Goa dishes', 15000);
    const after = await evaluate('document.querySelectorAll("#food-results .food-card").length');
    if (before === after) throw new Error('Destination filter did not change the dish set');
  });

  await interaction('break journey builds a chain', async () => {
    await go('/routes?tab=break');
    await waitForExpr('document.querySelector("[data-stop=\\"0\\"]")?.options.length > 1', 'break city options', 15000);
    await setField('[data-stop="0"]', 'delhi', 'change');
    await setField('[data-stop="1"]', 'jaipur', 'change');
    await setField('[data-stop="2"]', 'udaipur', 'change');
    await click('#break-form button[type="submit"]');
    await waitForExpr('/Delhi/i.test(document.querySelector("#break-results")?.innerText || "") && /Udaipur/i.test(document.querySelector("#break-results")?.innerText || "")', 'break journey legs', 30000);
  });

  await interaction('road trip estimates a drive', async () => {
    await go('/road-trip');
    await waitForExpr('document.querySelector("#road-origin")?.options.length > 1', 'road city options', 15000);
    await click('#road-form button[type="submit"]');
    await waitForExpr('/Total estimate/i.test(document.querySelector("#road-results")?.innerText || "") && /Jaisalmer/i.test(document.querySelector("#road-results")?.innerText || "")', 'road trip estimate', 30000);
  });

  await interaction('new trip opens the itinerary', async () => {
    await go('/trips');
    await click('#new-trip');
    await waitForExpr('Boolean(document.querySelector("#new-trip-form"))', 'new trip modal', 8000);
    await setField('#new-trip-title', 'Browser smoke test trip');
    await click('#create-trip');
    await waitForExpr('document.getElementById("app")?.dataset.route?.startsWith("/itinerary/")', 'new trip itinerary', 20000);
  });

  await interaction('journal saves an entry', async () => {
    await go('/journal');
    await click('#new-entry');
    await waitForExpr('Boolean(document.querySelector("#journal-form"))', 'journal modal', 8000);
    await setField('#journal-title', 'Browser smoke journal entry');
    await setField('#journal-date', new Date().toISOString().slice(0, 10));
    await setField('#journal-content', 'A short automated check that the journal saves and re-renders.');
    await click('#save-entry');
    await waitForExpr('!document.querySelector("#journal-form") && /Browser smoke journal entry/i.test(document.getElementById("app")?.innerText || "")', 'journal entry saved', 15000);
  });

  await interaction('price watch adds and removes', async () => {
    await go('/deals');
    await waitForExpr('Boolean(document.querySelector("#alert-form[data-ready=\\"1\\"]")) && Boolean(document.querySelector(".alert-card"))', 'alert form', 10000);
    await sleep(300);
    await setField('#alert-label', 'Browser smoke price watch');
    await setField('#alert-type', 'flight');
    await setField('#alert-price', '4500');
    await click('#alert-form button[type="submit"]');
    await waitForExpr('/Browser smoke price watch/i.test(document.getElementById("app")?.innerText || "")', 'watch added', 15000);
    await waitForExpr('/Browser smoke price watch/i.test(document.getElementById("app")?.innerText || "")', 'watch added', 15000);
    const clicked = await evaluate(`(() => {
      const card = [...document.querySelectorAll('.alert-card')].find((item) => item.innerText.includes('Browser smoke price watch'));
      const button = card?.querySelector('[data-remove-alert]');
      if (!button) return false;
      button.click();
      return true;
    })()`);
    if (!clicked) throw new Error('Could not find the watch remove button');
    await waitForExpr('Boolean(document.querySelector("[data-confirm]"))', 'remove confirmation', 8000);
    await click('[data-confirm]');
    await waitForExpr('!/Browser smoke price watch/i.test(document.getElementById("app")?.innerText || "")', 'watch removed', 15000);
  });

  await interaction('profile saves', async () => {
    await go('/profile');
    await waitForExpr('Boolean(document.querySelector("#prof-fullName"))', 'profile form', 15000);
    const original = await evaluate('document.querySelector("#prof-fullName")?.value || ""');
    await setField('#prof-fullName', 'Demo Traveller');
    await click('#save-profile');
    await waitForExpr('document.querySelector("#toast-root")?.innerText.includes("Profile saved.")', 'profile saved toast', 12000);
    await setField('#prof-fullName', original);
    await click('#save-profile');
    await sleep(500);
  });

  await interaction('packing list opens', async () => {
    await go('/packing');
    await waitForExpr('Boolean(document.querySelector("[data-open-list]"))', 'packing list button', 15000);
    await click('[data-open-list]');
    await waitForExpr('Boolean(document.querySelector(".modal")) && Boolean(document.querySelector(".modal .check-item, .modal .progress-ring"))', 'packing modal', 10000);
    await closeModals();
  });

  await interaction('festival search narrows the calendar', async () => {
    await go('/festivals');
    await waitForExpr('document.querySelectorAll("#fest-results .card").length > 0', 'festival cards', 15000);
    const before = await evaluate('document.querySelectorAll("#fest-results .card").length');
    await setField('#fest-q', 'Diwali');
    await waitForExpr('!/loading/i.test(document.querySelector("#fest-count")?.innerText || "") && /Diwali/i.test(document.querySelector("#fest-results")?.innerText || "")', 'filtered festivals', 12000);
    const after = await evaluate('document.querySelectorAll("#fest-results .card").length');
    if (!(after > 0)) throw new Error('Festival search returned no cards');
    if (before === after) throw new Error('Festival search did not narrow the result set');
  });

  await interaction('preferences save and reload', async () => {
    await go('/profile/preferences');
    await waitForExpr('Boolean(document.querySelector("#prefs-form"))', 'preferences form', 12000);
    const original = await evaluate('document.querySelector("#pref-budget")?.value');
    await setField('#pref-budget', original === 'comfort' ? 'mid' : 'comfort', 'change');
    await click('#prefs-form button[type="submit"]');
    await waitForExpr('document.getElementById("app")?.dataset.route === "/profile"', 'preferences redirect', 12000);
    await go('/profile/preferences');
    await waitForExpr('Boolean(document.querySelector("#prefs-form"))', 'preferences reload', 12000);
    const saved = await evaluate('document.querySelector("#pref-budget")?.value');
    if (saved !== (original === 'comfort' ? 'mid' : 'comfort')) throw new Error(`Preference did not persist, got ${saved}`);
    await setField('#pref-budget', original, 'change');
    await click('#prefs-form button[type="submit"]');
    await waitForExpr('document.getElementById("app")?.dataset.route === "/profile"', 'preferences restore', 12000);
  });

  await interaction('notification marks read', async () => {
    await go('/');
    await click('#notif-toggle');
    await waitForExpr('document.querySelectorAll("#notif-list .notification-row").length > 0', 'notification list', 12000);
    const unreadBefore = await evaluate('document.querySelectorAll("#notif-list .notification-row.unread").length');
    if (unreadBefore > 0) {
      await click('#notif-list .notification-row.unread');
      await waitForExpr(`document.querySelectorAll("#notif-list .notification-row.unread").length === ${unreadBefore - 1}`, 'notification read state', 12000);
    }
    await closeModals();
  });

  await interaction('bookings hand off to an external partner', async () => {
    await go('/bookings');
    await waitForExpr('document.querySelectorAll("#partner-grid [data-partner]").length > 0', 'partner buttons', 15000);
    await evaluate(`(() => {
      window.__twLastHref = '';
      const original = HTMLAnchorElement.prototype.click;
      window.__twRestoreAnchor = () => { HTMLAnchorElement.prototype.click = original; };
      HTMLAnchorElement.prototype.click = function () { window.__twLastHref = this.href; };
      return true;
    })()`);
    try {
      await click('#partner-grid [data-partner]');
      await waitForExpr('window.__twLastHref && window.__twLastHref.length > 8', 'partner redirect URL', 15000);
      const href = await evaluate('window.__twLastHref');
      if (!/^https:\/\//.test(href)) throw new Error(`Partner URL is not external https: ${href}`);
    } finally {
      await evaluate('window.__twRestoreAnchor ? window.__twRestoreAnchor() : true');
    }
  });

  await interaction('itinerary activity add and delete', async () => {
    await go('/itinerary/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    await waitForExpr('Boolean(document.querySelector("[data-add-activity]"))', 'add activity button', 15000);
    await click('[data-add-activity]');
    await waitForExpr('Boolean(document.querySelector("#activity-form"))', 'activity modal', 8000);
    await setField('#act-title', 'Browser smoke activity');
    await click('#save-activity');
    await waitForExpr('!document.querySelector("#activity-form") && /Browser smoke activity/i.test(document.getElementById("app")?.innerText || "")', 'activity added', 15000);
    const clicked = await evaluate(`(() => {
      const activity = [...document.querySelectorAll('.activity')].find((item) => item.innerText.includes('Browser smoke activity'));
      const button = activity?.querySelector('[data-delete-activity]');
      if (!button) return false;
      button.click();
      return true;
    })()`);
    if (!clicked) throw new Error('Could not find delete button for the new activity');
    await waitForExpr('Boolean(document.querySelector("[data-confirm]"))', 'delete confirmation', 8000);
    await click('[data-confirm]');
    await waitForExpr('!/Browser smoke activity/i.test(document.getElementById("app")?.innerText || "")', 'activity removed', 15000);
  });

  await interaction('admin sees platform status', async () => {
    await evaluate(`window.__tripweaver.store.logout().then(() => window.__tripweaver.store.login('admin@tripweaver.in', 'Admin@1234')).then(() => true)`);
    await sleep(300);
    await go('/admin');
    await waitForExpr('/Platform configuration/i.test(document.getElementById("app")?.innerText || "") && /Mode/i.test(document.getElementById("app")?.innerText || "")', 'admin status', 15000);
    if (/Not configured/i.test(await evaluate('document.querySelector("#admin-host")?.innerText || ""')) === false) {
      throw new Error('Admin status did not render configuration values');
    }
    await evaluate(`window.__tripweaver.store.logout().then(() => window.__tripweaver.store.login('demo@tripweaver.in', 'Demo@1234')).then(() => true)`);
    await sleep(300);
  });

  await interaction('mobile navigation opens', async () => {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    try {
      await go('/');
      await click('#menu-toggle');
      await waitForExpr('document.querySelector("#mobile-drawer")?.getAttribute("aria-hidden") === "false"', 'mobile drawer open', 8000);
      await click('#mobile-drawer a[href="#/explore"]');
      await waitForExpr('document.getElementById("app")?.dataset.route === "/explore"', 'mobile navigation', 12000);
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride');
    }
  });

  await interaction('registration creates a session', async () => {
    await evaluate('window.__tripweaver.store.logout().then(() => true)');
    await sleep(200);
    await go('/register');
    await waitForExpr('Boolean(document.querySelector("#register-form"))', 'register form', 12000);
    const email = `smoke-${Date.now()}@example.com`;
    await setField('#reg-fullName', 'Smoke Tester');
    await setField('#reg-email', email);
    await setField('#reg-password', 'SmokeTest@123');
    await click('#register-form button[type="submit"]');
    await waitForExpr('document.getElementById("app")?.dataset.route === "/dashboard"', 'registration session', 20000);
    const currentEmail = await evaluate('window.__tripweaver.store.state.user?.email || ""');
    if (currentEmail !== email) throw new Error(`Expected session for ${email}, got ${currentEmail}`);
    await evaluate(`window.__tripweaver.store.logout().then(() => window.__tripweaver.store.login('demo@tripweaver.in', 'Demo@1234')).then(() => true)`);
    await sleep(300);
  });

  const interactionFailures = interactionResults.filter((item) => item.status !== 'OK');
  console.log(`\n${interactionResults.length - interactionFailures.length}/${interactionResults.length} interaction checks passed.`);
  if (interactionFailures.length) {
    console.log('Interaction failures:');
    for (const failure of interactionFailures) console.log(` - ${failure.name}: ${failure.detail}`);
    process.exitCode = 1;
  }

  const failures = results.filter((result) => result.status !== 'OK');
  console.log(`\n${results.length - failures.length}/${results.length} route checks passed.`);
  if (failures.length) {
    console.log('Failures:');
    for (const failure of failures) console.log(` - ${failure.path}: ${failure.status}`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Browser smoke failed:', error);
  if (problems.length) {
    console.error('Captured problems:');
    for (const problem of problems) console.error(` - ${problem}`);
  } else {
    console.error('No runtime errors captured. Current page state:');
    try {
      const state = await evaluate(`(() => ({
        url: location.href,
        ready: document.readyState,
        app: (document.getElementById('app')?.innerText || '').slice(0, 400),
        scripts: [...document.scripts].map((s) => s.src || 'inline').slice(-6),
        store: Boolean(window.__tripweaverStore),
        appExports: Boolean(window.__tripweaver)
      }))()`);
      console.error(state);
    } catch (inner) {
      console.error('Could not read page state:', inner.message);
    }
  }
  process.exitCode = 1;
} finally {
  cdp.close();
  cleanup();
}
