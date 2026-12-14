/* TripWeaver India — application bootstrap
 * Boots the store, renders site chrome, starts the hash router and drives
 * page mount/cleanup with auth guards, scroll restoration and error handling.
 */

import { store } from './lib/store.js';
import {
  start, resolve, parseLocation, navigate, allRoutes, activeSection
} from './lib/router.js';
import { renderHeader, renderFooter } from './components/layout.js';
import { destroyAllMaps } from './lib/map.js';
import { toast, errorState } from './lib/ui.js';

/* Import every page module so each self-registers via register(...). */
import './pages/home.js';
import './pages/explore.js';
import './pages/destination.js';
import './pages/routes.js';
import './pages/planner.js';
import './pages/itinerary.js';
import './pages/trips.js';
import './pages/dashboard.js';
import './pages/budget.js';
import './pages/hotels.js';
import './pages/food.js';
import './pages/weather.js';
import './pages/hidden-gems.js';
import './pages/experiences.js';
import './pages/packing.js';
import './pages/festivals.js';
import './pages/safety.js';
import './pages/groups.js';
import './pages/group.js';
import './pages/bookings.js';
import './pages/deals.js';
import './pages/journal.js';
import './pages/login.js';
import './pages/register.js';
import './pages/profile.js';
import './pages/shared.js';
import './pages/about.js';
import './pages/admin.js';
import './pages/assistant.js';
import { notFoundPage } from './pages/404.js';

const APP = document.getElementById('app');
let currentCleanup = null;
let currentPath = '';

function notFoundMarkup(path) {
  const missing = escapeHtml(path);
  return `
    <section class="section-tight">
      <div class="container">
        <div class="card card-pad" style="text-align:center">
          <span class="tag">404</span>
          <h1 style="margin-top:12px">Page not found</h1>
          <p class="small muted mt-2">“/${missing}” is not a TripWeaver route yet.</p>
          <div class="row mt-3" style="justify-content:center;gap:8px">
            <a class="btn btn-primary" href="#/">Home</a>
            <a class="btn btn-ghost" href="#/explore">Explore</a>
            <a class="btn btn-ghost" href="#/planner">Planner</a>
          </div>
        </div>
      </div>
    </section>
  `;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function routeOptionsFor(path) {
  const match = resolve(path);
  return match ? match.route.options : {};
}

async function renderRoute() {
  const location = parseLocation();
  const match = resolve(location.path);
  const route = match ? match.route : null;
  const params = match ? match.params : {};
  const ctx = { ...location, params };

  /* Auth guard: routes registered with { auth: true } require a session. */
  if (route && route.options.auth && !store.isAuthed) {
    const next = encodeURIComponent(location.full);
    navigate(`/login?next=${next}`, { replace: true });
    return;
  }
  if (route && route.options.admin && store.state.user?.role !== 'admin') {
    toast('Administrator access is required for that page.', { type: 'error' });
    navigate('/dashboard', { replace: true });
    return;
  }

  /* Tear down previous page. */
  if (currentCleanup) {
    try { currentCleanup(); } catch { /* ignore */ }
    currentCleanup = null;
  }
  destroyAllMaps();

  const module = route ? route.module : null;
  const host = APP;

  /* Render the page shell. Use the dedicated 404 module for unmatched routes. */
  const page = module || notFoundPage;
  const pageCtx = module ? ctx : { ...location, params: { rest: location.path.slice(1) || 'home' } };

  if (page.render) {
    try {
      host.innerHTML = await page.render(pageCtx);
    } catch (error) {
      host.innerHTML = `<section class="section-tight"><div class="container">${errorState(error)}</div></section>`;
      host.dataset.route = location.path;
      renderHeader();
      return;
    }
  } else {
    host.innerHTML = notFoundMarkup(location.path);
  }

  /* Mount the page controller. */
  if (module && module.mount) {
    try {
      const cleanup = module.mount.length === 1
        ? await module.mount(host)
        : await module.mount(ctx, host);
      currentCleanup = typeof cleanup === 'function' ? cleanup : null;
    } catch (error) {
      host.innerHTML = `<section class="section-tight"><div class="container">${errorState(error, { retryId: 'route-retry' })}</div></section>`;
      host.querySelector('#route-retry')?.addEventListener('click', renderRoute);
    }
  }

  /* Scroll to top on navigation, refresh chrome (active section / auth). */
  window.scrollTo(0, 0);
  host.dataset.route = location.path;
  renderHeader();
  currentPath = location.path;
}

async function boot() {
  try {
    await store.init();
  } catch (error) {
    console.warn('[tripweaver] store init failed', error);
  }

  renderHeader();
  renderFooter();

  /* Keep the header in sync as soon as auth state changes, without a reload. */
  store.subscribe((state, event) => {
    if (event === 'auth') renderHeader();
  });

  start(renderRoute);
  renderRoute();

  /* Global unhandled error reporting as a toast, never a blank failure. */
  window.addEventListener('error', (event) => {
    console.error('[tripweaver] uncaught error', event.error || event.message);
    toast('Something unexpected happened. Reload the page if it keeps occurring.', { type: 'warning', duration: 6000 });
  });
  window.addEventListener('unhandledrejection', (event) => {
    console.error('[tripweaver] unhandled rejection', event.reason);
    toast('A request failed. Check your connection and try again.', { type: 'warning', duration: 6000 });
  });

  /* Expose for console debugging. */
  window.__tripweaver = { store, navigate, route: renderRoute };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
