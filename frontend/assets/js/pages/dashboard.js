/* Personal dashboard: counts, next trip, spending, quick actions */

import { api } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register } from '../lib/router.js';
import {
  escapeHtml, icon, inr, formatDate, formatDateRange, formatDateShort,
  refreshIcons, statusBadge, titleCase, imageFallback, initials
} from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast } from '../lib/ui.js';
import { spendBar } from '../lib/charts.js';

function statCard(label, value, sub, iconName) {
  return `
    <div class="card stat-card">
      <div class="label"><span>${escapeHtml(label)}</span>${icon(iconName)}</div>
      <div class="value">${value}</div>
      <div class="sub">${escapeHtml(sub || '')}</div>
    </div>
  `;
}

function quickActions() {
  const actions = [
    ['/planner', 'wand-sparkles', 'Draft a trip', 'Describe it in a sentence'],
    ['/routes', 'route', 'Compare journeys', 'Rail, air, bus or road'],
    ['/groups', 'users', 'Plan with friends', 'Vote and split costs'],
    ['/budget', 'chart-pie', 'Track a budget', 'Estimated vs actual'],
    ['/packing', 'list-checks', 'Pack properly', 'Season-aware checklists'],
    ['/assistant', 'message-circle', 'Ask a question', 'Rules, not live inventory']
  ];
  return `<div class="grid-3">${actions.map(([href, iconName, title, sub]) => `
    <a class="card card-hover card-pad" href="#${href}" style="display:flex;gap:12px;align-items:flex-start">
      <span class="icon-disc">${icon(iconName)}</span>
      <span><strong style="display:block;font-size:.9rem">${escapeHtml(title)}</strong><span class="tiny muted">${escapeHtml(sub)}</span></span>
    </a>
  `).join('')}</div>`;
}

function nextTripCard(trip) {
  if (!trip) {
    return emptyState({ iconName: 'luggage', title: 'No upcoming trip yet', body: 'Start with a destination guide or ask the planner for a draft. Your next trip will appear here.', action: { label: 'Plan a trip', href: '#/planner' } });
  }
  return `
    <div class="next-trip">
      <img src="${escapeHtml(imageFallback(trip.coverImage))}" alt="${escapeHtml(trip.title)}" loading="lazy">
      <div class="body">
        <div class="row" style="gap:8px">${statusBadge(trip.dataSource === 'GEMINI' ? 'GEMINI' : 'DEMO')}<span class="tag" style="background:rgba(255,255,255,.12);color:#fff">${escapeHtml(titleCase(trip.status || 'planning'))}</span></div>
        <h2>${escapeHtml(trip.title)}</h2>
        <p class="small" style="color:rgba(255,255,255,.75)">${escapeHtml(formatDateRange(trip.startDate, trip.endDate))} · ${escapeHtml(trip.destinationName || 'India')}</p>
        <div class="countdown"><strong>${trip.daysToGo ?? '—'}</strong><span>${trip.daysToGo === 1 ? 'day to go' : 'days to go'}</span></div>
        <div class="row">
          <a class="btn btn-white btn-sm" href="#/itinerary/${encodeURIComponent(trip.id)}">${icon('map')}Open itinerary</a>
          <a class="btn btn-sm" href="#/itinerary/${encodeURIComponent(trip.id)}?tab=packing" style="border-color:rgba(255,255,255,.3);color:#fff">${icon('list-checks')}Packing</a>
        </div>
      </div>
    </div>
  `;
}

export const dashboardPage = {
  title: 'Dashboard — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Your travels',
        title: 'Everything you are planning, in one calm place.',
        lede: 'Upcoming trips, spending, saved places and the next useful action. Figures come from your plans and manual expense entries — never from a live price feed.',
        actions: `<a class="btn btn-primary" href="#/planner">${icon('wand-sparkles')}Draft a new trip</a><a class="btn btn-ghost" href="#/explore">Explore India</a>`
      })}
      <section class="section-tight">
        <div class="container" id="dashboard-host">${inlineLoader('Loading your dashboard…')}</div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#dashboard-host');
    try {
      const data = await api.get('/dashboard');
      const stats = data.stats || {};
      host.innerHTML = `
        <div class="between" style="align-items:flex-start;flex-wrap:wrap">
          <div>
            <span class="eyebrow">Namaste, ${escapeHtml((data.user?.fullName || 'traveller').split(' ')[0])}</span>
            <h2 class="mt-1">${stats.upcomingTrips ? `${stats.upcomingTrips} ${stats.upcomingTrips === 1 ? 'trip is' : 'trips are'} ahead.` : 'A blank map is an invitation.'}</h2>
            <p class="small muted mt-1">${escapeHtml(data.dataNote || '')}</p>
          </div>
          <div class="row">
            <a class="btn btn-sm btn-soft" href="#/trips">${icon('luggage')}All trips</a>
            <a class="btn btn-sm btn-ghost" href="#/profile/export" id="export-data">${icon('download')}Export my data</a>
          </div>
        </div>
        <div class="stat-grid mt-3">
          ${statCard('Trips planned', stats.totalTrips ?? 0, `${stats.plannedDays ?? 0} days sketched`, 'luggage')}
          ${statCard('Upcoming', stats.upcomingTrips ?? 0, stats.daysToNextTrip !== null ? `next in ${stats.daysToNextTrip} days` : 'nothing on the calendar', 'calendar')}
          ${statCard('Estimated spend', inr(stats.estimatedSpend || 0), 'from your plans', 'calculator')}
          ${statCard('Actual logged', inr(stats.actualSpend || 0), 'manual entries only', 'receipt')}
        </div>

        <div class="dash-grid mt-4">
          <div class="stack">
            ${nextTripCard(data.nextTrip)}
            <div class="card card-pad">
              <div class="between"><div><span class="eyebrow no-rule">Spending pulse</span><h3>Last six months</h3></div><span class="tag">Actual only</span></div>
              <div class="chart-box mt-2" style="height:220px"><canvas id="spend-chart" aria-label="Actual spending over the last six months"></canvas></div>
              <p class="tiny muted mt-2">${icon('info')} No live pricing is used. This chart counts expenses you entered or generated estimates in your plans.</p>
            </div>
            <div>
              <div class="between"><span class="eyebrow">Keep moving</span><a class="btn-link small" href="#/trips">Open my trips ${icon('arrow-right')}</a></div>
              <div class="mt-2">${quickActions()}</div>
            </div>
          </div>
          <aside class="stack">
            <div class="card card-pad">
              <div class="between"><h3 style="font-size:1rem">Notifications</h3><a class="btn-link tiny" href="#/profile/notifications">Manage</a></div>
              ${(data.recentNotifications || []).length ? `
                <div class="stack-sm mt-2">
                  ${data.recentNotifications.map((item) => `
                    <div class="alert-card">
                      <span class="icon-disc sm">${icon(item.type === 'group' ? 'users' : item.type === 'weather' ? 'cloud-sun' : 'bell')}</span>
                      <div><h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(item.message)}</p><span class="tiny muted">${escapeHtml(formatDateShort(item.createdAt))}</span></div>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="small muted mt-2">No unread notifications. Trip reminders and group votes will appear here.</p>`}
            </div>
            <div class="card card-pad">
              <div class="between"><h3 style="font-size:1rem">Saved places</h3><a class="btn-link tiny" href="#/profile">See all</a></div>
              ${(data.savedPreview || []).length ? `
                <div class="saved-mini mt-2">
                  ${data.savedPreview.map((row) => `
                    <a href="#/destination/${encodeURIComponent(row.destinationId)}">
                      <img src="${escapeHtml(imageFallback(row.destination?.heroImage))}" alt="${escapeHtml(row.destination?.name || 'Saved destination')}" loading="lazy">
                      <span>${escapeHtml(row.destination?.name || row.destinationId)}</span>
                    </a>
                  `).join('')}
                </div>
              ` : `<p class="small muted mt-2">Tap the heart on any destination to keep it here.</p>`}
              <div class="summary-grid mt-3" style="grid-template-columns:1fr 1fr">
                <div class="summary-tile"><span class="label">Destinations</span><div class="value sm">${stats.savedDestinations ?? 0}</div></div>
                <div class="summary-tile"><span class="label">Groups</span><div class="value sm">${stats.groups ?? 0}</div></div>
                <div class="summary-tile"><span class="label">Packing lists</span><div class="value sm">${stats.packingLists ?? 0}</div></div>
                <div class="summary-tile"><span class="label">Completed trips</span><div class="value sm">${stats.completedTrips ?? 0}</div></div>
              </div>
            </div>
            <div class="data-note">${icon('shield-check')} Your account mode is <strong>${escapeHtml(store.state.apiMode === 'supabase' ? 'Supabase' : 'local demo store')}</strong>. Demo data lives on this development server only.</div>
          </aside>
        </div>
      `;
      refreshIcons(host);
      if (window.Chart) {
        const labels = (data.spendingChart || []).map((row) => {
          try { return new Date(`${row.month}-01T00:00:00Z`).toLocaleString('en-IN', { month: 'short' }); } catch { return row.month; }
        });
        spendBar(host.querySelector('#spend-chart'), labels, (data.spendingChart || []).map(() => 0), (data.spendingChart || []).map((row) => row.actual));
      }
      host.querySelector('#export-data')?.addEventListener('click', async (event) => {
        event.preventDefault();
        try {
          const payload = await api.get('/profile/export');
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `tripweaver-data-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          toast('Your data export has downloaded.', { type: 'success' });
        } catch (error) { toast(error.message, { type: 'error' }); }
      });
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'dashboard-retry' });
      host.querySelector('#dashboard-retry')?.addEventListener('click', () => { host.innerHTML = inlineLoader('Retrying…'); dashboardPage.mount(ctx, root); });
    }
  }
};

register('/dashboard', dashboardPage, { auth: true });
