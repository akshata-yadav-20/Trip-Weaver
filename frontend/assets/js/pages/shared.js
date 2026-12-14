/* Public shared itinerary — read-only */

import { api, downloadFile } from '../lib/api.js';
import { register } from '../lib/router.js';
import { escapeHtml, icon, inr, formatDate, formatDateRange, refreshIcons, statusBadge } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, toast } from '../lib/ui.js';
import { spendBar } from '../lib/charts.js';

export const sharedPage = {
  title: 'Shared itinerary — TripWeaver',
  async render(ctx) {
    return `
      ${pageHero({
        eyebrow: 'Read-only shared plan',
        title: 'Shared itinerary.',
        lede: 'Anyone with the link can read this plan. It shows days, activities and estimated costs — never private account details or bookings.',
        actions: `<a class="btn btn-ghost" href="/">${icon('arrow-left')}TripWeaver home</a>`
      })}
      <section class="section-tight">
        <div class="container" id="shared-host">${inlineLoader('Loading shared plan…')}</div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#shared-host');
    try {
      const trip = await api.get(`/share/${encodeURIComponent(ctx.params.token)}`);
      hero(trip);
      renderTab('plan');
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'shared-retry' });
      host.querySelector('#shared-retry')?.addEventListener('click', () => sharedPage.mount(ctx, root));
    }

    function hero(trip) {
      host.__trip = trip;
      const dayCount = trip.days?.length || 1;
      host.innerHTML = `
        <div class="plan-header">
          <div style="flex:1;min-width:260px">
            <div class="route-badges">
              ${statusBadge(trip.dataSource === 'GEMINI' ? 'GEMINI' : 'DEMO')}
              ${statusBadge('ESTIMATED', 'Costs estimated')}
              <span class="tag teal">Shared read-only</span>
            </div>
            <h1 style="margin-top:8px">${escapeHtml(trip.title)}</h1>
            <div class="route-meta mt-1 small muted">
              <span>${icon('map-pin')} ${escapeHtml(trip.destinationName || 'Destination flexible')}</span>
              <span>${icon('calendar')} ${escapeHtml(formatDateRange(trip.startDate, trip.endDate))}</span>
              <span>${icon('moon')} ${dayCount} days</span>
              <span>${icon('users')} ${trip.travellers || 1} ${trip.travellers === 1 ? 'traveller' : 'travellers'}</span>
              <span>${icon('wallet')} ${trip.budget ? `${inr(trip.budget)} budget` : 'No budget set'}</span>
            </div>
          </div>
          <div class="stack-sm" style="min-width:190px">
            <button type="button" class="btn btn-sm btn-ghost" id="export-ics">${icon('calendar-plus')}Calendar</button>
            <button type="button" class="btn btn-sm btn-ghost" id="print-trip">${icon('printer')}Print</button>
          </div>
        </div>
        <div class="split mt-3" style="grid-template-columns:minmax(0,1.6fr) minmax(0,.75fr);align-items:start">
          <div class="stack" id="plan-body"></div>
          <aside class="stack sticky">
            <div class="card card-pad">
              <span class="eyebrow no-rule">Trip notes</span>
              <p class="small mt-1">${escapeHtml(trip.notes || 'No trip notes yet.')}</p>
            </div>
            <div class="data-note">${icon('shield-check')} This is a read-only shared plan. Days, times and costs are estimates. Live schedules must be confirmed with the operator.</div>
          </aside>
        </div>
      `;
      refreshIcons(host);
      host.querySelector('#print-trip')?.addEventListener('click', () => window.print());
      host.querySelector('#export-ics')?.addEventListener('click', async () => {
        try {
          await downloadFile(`/share/${encodeURIComponent(ctx.params.token)}/calendar.ics`, `${trip.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`);
          toast('Calendar file downloaded.', { type: 'success' });
        } catch (error) { toast(error.message, { type: 'error' }); }
      });
    }

    function renderTab(tab) {
      const body = host.querySelector('#plan-body');
      if (!body) return;
      body.innerHTML = `
        <div class="itinerary-tabs" role="tablist" aria-label="Itinerary sections">
          <button type="button" role="tab" data-tab="plan" class="${tab === 'plan' ? 'active' : ''}">Day-by-day</button>
          <button type="button" role="tab" data-tab="budget" class="${tab === 'budget' ? 'active' : ''}">Budget</button>
        </div>
        <div class="mt-3" id="tab-content"></div>
      `;
      const content = body.querySelector('#tab-content');
      if (tab === 'plan') {
        const trip = host.__trip;
        content.innerHTML = `
          ${(trip.days || []).map((day) => `
            <article class="day-card">
              <div class="day-head">
                <span class="day-num">${String(day.dayNumber || 1).padStart(2, '0')}</span>
                <div style="min-width:0"><h3>${escapeHtml(day.title || `Day`)}</h3><p class="small muted">${escapeHtml(day.notes || '')}</p></div>
                <span class="date-chip">${escapeHtml(formatDate(day.date, 'ddd, D MMM'))}</span>
              </div>
              <div class="activity-list">
                ${(day.activities || []).map((activity) => `
                  <div class="activity" style="padding:10px 0;border-bottom:1px solid var(--border)">
                    <div class="activity-time">${escapeHtml(activity.startTime || '—')}</div>
                    <h4 style="margin:4px 0 2px">${escapeHtml(activity.title)}</h4>
                    <p class="small muted">${escapeHtml(activity.description || '')}</p>
                    <div class="row small muted" style="margin-top:6px">
                      ${activity.category ? `<span>${icon('activity')} ${escapeHtml(activity.category)}</span>` : ''}
                      ${activity.durationMin ? `<span>${icon('clock')} ${Math.round(activity.durationMin / 60)}h</span>` : ''}
                      ${activity.estCost ? `<span>${icon('wallet')} ${inr(activity.estCost)} est.</span>` : ''}
                    </div>
                  </div>
                `).join('') || '<p class="muted small" style="padding:18px 20px">Nothing planned yet.</p>'}
              </div>
            </article>
          `).join('') || '<p class="muted small">No days planned.</p>'}
        `;
      } else {
        content.innerHTML = `<div id="budget-panel">${inlineLoader('Loading budget…')}</div>`;
        loadBudget(content);
      }
      refreshIcons(body);
      body.querySelectorAll('[data-tab]').forEach((button) => button.addEventListener('click', () => renderTab(button.dataset.tab)));
    }

    let trip;
    const loadBudget = async (hostEl) => {
      try {
        const summary = await api.get(`/trips/${encodeURIComponent(trip.id)}/budget`);
        hostEl.innerHTML = `
          <div class="summary-grid">
            <div class="summary-tile"><span class="label">Budget</span><div class="value">${summary.budget ? inr(summary.budget) : '—'}</div></div>
            <div class="summary-tile"><span class="label">Estimated</span><div class="value">${inr(summary.estimated)}</div></div>
            <div class="summary-tile"><span class="label">Actual</span><div class="value">${inr(summary.actual)}</div></div>
            <div class="summary-tile"><span class="label">Remaining</span><div class="value">${summary.remaining === null ? '—' : inr(summary.remaining)}</div></div>
          </div>
        `;
        refreshIcons(hostEl);
        if (window.Chart) spendBar(hostEl.querySelector('#expense-chart') || document.createElement('canvas'), [], [], []);
      } catch { hostEl.innerHTML = '<p class="muted small">Budget unavailable.</p>'; }
    };
  }
};

register('/shared/:token', sharedPage);
