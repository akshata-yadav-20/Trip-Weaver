/* Price watchlist — architecture only, no live monitoring */

import { api } from '../lib/api.js';
import { register } from '../lib/router.js';
import { escapeHtml, icon, inr, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast, confirmDialog, setButtonLoading, modal } from '../lib/ui.js';

export const dealsPage = {
  title: 'Price watchlist — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Watch a price',
        title: 'Watchlist only — no live monitoring.',
        lede: 'TripWeaver has no licensed live price feed. Save a target price as a reminder to check a partner yourself. You will not receive price-drop alerts.',
        actions: `<a class="btn btn-ghost" href="#/hotels">${icon('bed')}Stays</a><a class="btn btn-ghost" href="#/bookings">${icon('file-text')}Bookings</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div id="alerts-host">${inlineLoader('Loading your watchlist…')}</div>
          <div class="section-head mt-4">
            <div><span class="eyebrow">Add a watch</span><h2>What are you watching?</h2><p>Pick a stay style, route or activity and the price you hope to pay.</p></div>
          </div>
          <div class="card card-pad">
            <form id="alert-form" class="form-grid">
              <div class="field"><label for="alert-label">Label</label><input class="input" id="alert-label" name="label" maxlength="120" placeholder="e.g. Goa beach house under ₹4,000"></div>
              <div class="field"><label for="alert-type">Entity type</label><select class="select" id="alert-type" name="entityType"><option value="hotel">Hotel / stay</option><option value="flight">Flight</option><option value="train">Train</option><option value="bus">Bus</option><option value="activity">Activity</option></select></div>
              <div class="field"><label for="alert-entity">Entity id <span class="tiny muted">hotel id for stays, or leave free text</span></label><input class="input" id="alert-entity" name="entityId" maxlength="100" placeholder="hotel-goa-1"></div>
              <div class="field"><label for="alert-price">Target price (₹)</label><input class="input" id="alert-price" name="targetPrice" type="number" min="100" step="100" required></div>
              <div class="form-error full" id="alert-error" role="alert"></div>
              <div class="field full"><button class="btn btn-primary" type="submit">${icon('plus')}Add watch</button></div>
            </form>
          </div>
          <div class="data-note mt-4">${icon('shield-check')} Status is always MONITORING_UNAVAILABLE. Treat each entry as a personal reminder, not an alert service.</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#alerts-host');
    const form = root.querySelector('#alert-form');
    const error = root.querySelector('#alert-error');

    const render = (alerts, capabilities) => {
      if (!alerts.length) {
        host.innerHTML = emptyState({ iconName: 'clock', title: 'Your watchlist is empty', body: 'Add a watch below. It is a reminder, not an active price feed.', action: { label: 'Add a watch', href: '#' } });
        return;
      }
      host.innerHTML = `<div class="grid-3">${alerts.map((alert) => `
        <article class="card alert-card card-hover">
          <div class="between">
            <div>
              <h3>${escapeHtml(alert.label || `${alert.entityType} watch`)}</h3>
              <p class="small muted">${escapeHtml(alert.entityType)} · target ${inr(alert.targetPrice)} · ${escapeHtml(alert.currency || 'INR')}</p>
            </div>
            <span class="badge status-monitoring-unavailable">${escapeHtml(alert.statusLabel || 'Monitoring not active')}</span>
          </div>
          <p class="tiny muted mt-1">${escapeHtml(alert.note || '')}</p>
          <div class="row mt-2">
            <button type="button" class="btn btn-sm btn-ghost text-danger" data-remove-alert="${escapeHtml(alert.id)}">${icon('trash-2')}Remove</button>
          </div>
        </article>
      `).join('')}</div>`;
      refreshIcons(host);
      if (capabilities) {
        const note = document.createElement('div');
        note.className = 'data-note mt-2';
        note.innerHTML = `${icon('info')} ${escapeHtml(capabilities.reason || '')}`;
        host.parentNode?.insertBefore(note, host.nextSibling);
      }
    };

    try {
      const data = await api.get('/price-alerts');
      render(data.items || [], data.capabilities);
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'deals-retry' });
      host.querySelector('#deals-retry')?.addEventListener('click', () => dealsPage.mount(ctx, root));
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      error.textContent = '';
      const button = form.querySelector('button[type="submit"]');
      setButtonLoading(button, true);
      try {
        await api.post('/price-alerts', {
          label: form.querySelector('#alert-label').value.trim(),
          entityType: form.querySelector('#alert-type').value,
          entityId: form.querySelector('#alert-entity').value.trim() || null,
          targetPrice: Number(form.querySelector('#alert-price').value)
        });
        toast('Watch added.', { type: 'success' });
        form.reset();
        dealsPage.mount(ctx, root);
      } catch (requestError) {
        error.textContent = requestError.message;
        setButtonLoading(button, false);
      }
    });
    form.dataset.ready = '1';

    host.addEventListener('click', async (event) => {
      const remove = event.target.closest('[data-remove-alert]');
      if (!remove) return;
      const confirmed = await confirmDialog({ title: 'Remove this watch?', message: 'You will stop being reminded to check this price.', confirmLabel: 'Remove', danger: true });
      if (!confirmed) return;
      try {
        await api.delete(`/price-alerts/${encodeURIComponent(remove.dataset.removeAlert)}`);
        toast('Watch removed.', { type: 'success' });
        dealsPage.mount(ctx, root);
      } catch (requestError) { toast(requestError.message, { type: 'error' }); }
    });
  }
};

register('/deals', dealsPage, { auth: true });
