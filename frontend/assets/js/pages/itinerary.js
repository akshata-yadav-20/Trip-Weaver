/* Itinerary detail: day-by-day editing, budget, packing, sharing and export */

import { api, downloadFile } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate, replaceQuery, parseLocation } from '../lib/router.js';
import {
  escapeHtml, icon, inr, formatDate, formatDateRange, addDaysIso, todayIso,
  refreshIcons, statusBadge, titleCase, nightsBetween, imageFallback
} from '../lib/utils.js';
import {
  pageHero, errorState, toast, modal, confirmDialog, inlineLoader,
  setButtonLoading, emptyState, statusLegend
} from '../lib/ui.js';
import { spendBar } from '../lib/charts.js';
import { createMap, addDestinationMarker, mapFallbackText } from '../lib/map.js';

const SLOTS = [
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
  ['evening', 'Evening'],
  ['night', 'Night']
];

const EXPENSE_CATEGORIES = [
  ['transport', 'Transport'],
  ['accommodation', 'Accommodation'],
  ['food', 'Food'],
  ['activities', 'Activities'],
  ['shopping', 'Shopping'],
  ['health', 'Health'],
  ['misc', 'Miscellaneous']
];

const STATUS_OPTIONS = ['planning', 'booked', 'completed', 'cancelled'];

function tabs(active) {
  const items = [['plan', 'Day-by-day'], ['budget', 'Budget & expenses'], ['packing', 'Packing']];
  return `
    <div class="itinerary-tabs" role="tablist" aria-label="Itinerary sections">
      ${items.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${active === id}" class="${active === id ? 'active' : ''}">${escapeHtml(label)}</button>`).join('')}
    </div>
  `;
}

function activityRow(day, activity, index) {
  return `
    <div class="activity" data-activity="${escapeHtml(activity.id)}">
      <div class="activity-time">${escapeHtml(activity.startTime || '—')}<span>${escapeHtml(SLOTS.find(([id]) => id === activity.timeSlot)?.[1] || activity.timeSlot || '')}</span></div>
      <div>
        <h4>${escapeHtml(activity.title)}</h4>
        <p>${escapeHtml(activity.description || '')}</p>
        <div class="activity-tag">
          <span class="tag tiny">${escapeHtml(titleCase(activity.category || 'activity'))}</span>
          ${activity.durationMin ? `<span class="tag tiny">${Math.round((Number(activity.durationMin) / 60) * 10) / 10}h</span>` : ''}
          ${activity.estCost ? `<span class="tag outline tiny">${inr(activity.estCost)} est.</span>` : ''}
          ${activity.source && /DRAFT/.test(activity.source) ? statusBadge(activity.source === 'GEMINI_DRAFT' ? 'GEMINI' : 'RULE_BASED') : ''}
        </div>
      </div>
      <div class="activity-tools">
        <button type="button" class="icon-btn" data-move-up="${index}" data-day="${escapeHtml(day.id)}" aria-label="Move ${escapeHtml(activity.title)} up" ${index === 0 ? 'disabled' : ''}>${icon('arrow-up')}</button>
        <button type="button" class="icon-btn" data-move-down="${index}" data-day="${escapeHtml(day.id)}" aria-label="Move ${escapeHtml(activity.title)} down" ${index === (day.activities || []).length - 1 ? 'disabled' : ''}>${icon('arrow-down')}</button>
        <button type="button" class="icon-btn" data-edit-activity="${escapeHtml(activity.id)}" data-day="${escapeHtml(day.id)}" aria-label="Edit ${escapeHtml(activity.title)}">${icon('pencil')}</button>
        <button type="button" class="icon-btn" data-delete-activity="${escapeHtml(activity.id)}" data-day="${escapeHtml(day.id)}" aria-label="Delete ${escapeHtml(activity.title)}">${icon('trash-2')}</button>
      </div>
    </div>
  `;
}

function dayCard(day, index) {
  return `
    <article class="day-card" data-day-card="${escapeHtml(day.id)}">
      <div class="day-head">
        <span class="day-num">${String(day.dayNumber || index + 1).padStart(2, '0')}</span>
        <div style="min-width:0">
          <h3>${escapeHtml(day.title || `Day ${index + 1}`)}</h3>
          <p>${escapeHtml(day.notes || 'No notes for this day yet.')}</p>
        </div>
        <span class="date-chip">${escapeHtml(formatDate(day.date, 'ddd, D MMM'))}</span>
        <div class="row" style="gap:2px">
          <button type="button" class="icon-btn" data-edit-day="${escapeHtml(day.id)}" aria-label="Edit day ${index + 1}">${icon('pencil')}</button>
          <button type="button" class="icon-btn" data-add-activity="${escapeHtml(day.id)}" aria-label="Add activity to day ${index + 1}">${icon('plus')}</button>
        </div>
      </div>
      <div class="activity-list">
        ${(day.activities || []).length ? day.activities.map((activity, activityIndex) => activityRow(day, activity, activityIndex)).join('') : `<p class="muted small" style="padding:18px 20px">Nothing planned yet. Add a first activity.</p>`}
      </div>
    </article>
  `;
}

function tripHeader(trip) {
  const dayCount = trip.days?.length || Math.max(1, nightsBetween(trip.startDate, trip.endDate) + 1);
  return `
    <div class="plan-header">
      <div style="flex:1;min-width:260px">
        <div class="route-badges">
          ${statusBadge(trip.dataSource === 'GEMINI' ? 'GEMINI' : trip.dataSource === 'RULE_BASED' ? 'RULE_BASED' : 'DEMO')}
          ${statusBadge('ESTIMATED', 'Costs estimated')}
          <span class="tag">${escapeHtml(titleCase(trip.status || 'planning'))}</span>
          ${trip.isPublic ? '<span class="tag teal">Shared</span>' : ''}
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
        <button type="button" class="btn btn-primary btn-block" id="edit-trip">${icon('pencil')}Edit trip</button>
        <div class="row" style="gap:6px">
          <button type="button" class="btn btn-sm btn-soft" id="share-trip">${icon('share-2')}Share</button>
          <button type="button" class="btn btn-sm btn-ghost" id="export-ics">${icon('calendar-plus')}Calendar</button>
          <button type="button" class="btn btn-sm btn-ghost" id="print-trip">${icon('printer')}Print</button>
        </div>
        <div class="row" style="gap:6px">
          <button type="button" class="btn btn-sm btn-ghost" id="duplicate-trip">${icon('copy')}Duplicate</button>
          <button type="button" class="btn btn-sm btn-ghost text-danger" id="delete-trip">${icon('trash-2')}Delete</button>
        </div>
      </div>
    </div>
  `;
}

function mapPanel(trip) {
  if (!trip.destinationId) return '';
  return `
    <div class="map-panel">
      <div class="map" id="trip-map" style="height:240px" aria-label="Map of ${escapeHtml(trip.destinationName || 'the destination')}"></div>
      <div class="map-chip-row"><span class="map-chip">${icon('map')} ${escapeHtml(trip.destinationName || 'Destination')} · OSM</span></div>
    </div>
  `;
}

function planTab(trip) {
  return `
    <div class="split" style="grid-template-columns:minmax(0,1.6fr) minmax(0,.75fr);align-items:start">
      <div class="stack">
        ${trip.days?.length ? trip.days.map(dayCard).join('') : emptyState({ iconName: 'calendar-plus', title: 'No days planned yet', body: 'Edit the trip dates, then add activities. You can also generate a draft with the AI planner.' })}
      </div>
      <aside class="stack sticky">
        ${mapPanel(trip)}
        <div class="card card-pad">
          <span class="eyebrow no-rule">Trip notes</span>
          <p class="small mt-1">${escapeHtml(trip.notes || 'No trip notes yet.')}</p>
          <button type="button" class="btn-link small mt-2" id="edit-trip-notes">${icon('pencil')}Edit notes</button>
        </div>
        <div class="data-note">${icon('shield-check')} Days, times and costs are plan estimates. Nothing here is a booking, and live schedules must be confirmed with the operator.</div>
        ${statusLegend({ compact: true })}
      </aside>
    </div>
  `;
}

function budgetTabPlaceholder() {
  return `<div id="budget-panel">${inlineLoader('Loading expense summary…')}</div>`;
}

function packingTabPlaceholder() {
  return `<div id="packing-panel">${inlineLoader('Loading packing lists…')}</div>`;
}

export const itineraryPage = {
  title: 'Itinerary — TripWeaver',
  async render(ctx) {
    return `
      <section class="section-tight">
        <div class="container">
          <div id="itinerary-hero">${inlineLoader('Loading your itinerary…')}</div>
          <div id="itinerary-body" class="mt-3"></div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const hero = root.querySelector('#itinerary-hero');
    const body = root.querySelector('#itinerary-body');
    let trip = null;
    let activeTab = ['plan', 'budget', 'packing'].includes(ctx.query.tab) ? ctx.query.tab : 'plan';
    let map = null;

    const loadTrip = async () => {
      trip = await api.get(`/itineraries/${encodeURIComponent(ctx.params.id)}`);
      hero.innerHTML = tripHeader(trip);
      renderTab(activeTab);
      bindHero();
      refreshIcons(root);
      drawMap();
    };

    const drawMap = () => {
      const el = root.querySelector('#trip-map');
      if (!el || !trip?.destinationId) return;
      if (!window.L) { mapFallbackText(el); return; }
      if (map) { try { map.remove(); } catch { /* ignore */ } }
      const destination = { id: trip.destinationId, name: trip.destinationName, lat: null, lng: null, href: `#/destination/${trip.destinationId}` };
      // Resolve coordinates from the curated destination catalogue, then draw the destination pin.
      api.get(`/destinations/${encodeURIComponent(trip.destinationId)}`, { auth: false })
        .then((detail) => {
          if (!root.contains(el)) return;
          map = createMap(el, { center: [detail.lat, detail.lng], zoom: 9, scrollWheelZoom: false });
          if (!map) { mapFallbackText(el); return; }
          addDestinationMarker(map, { ...destination, lat: detail.lat, lng: detail.lng, tagline: detail.tagline, stateName: detail.stateName });
        })
        .catch(() => mapFallbackText(el, 'The map could not be loaded. The plan below is still complete.'));
    };

    const renderTab = (tab) => {
      activeTab = tab;
      body.innerHTML = tabs(tab) + `<div class="mt-3" id="tab-content"></div>`;
      const content = body.querySelector('#tab-content');
      if (tab === 'plan') content.innerHTML = planTab(trip);
      else if (tab === 'budget') content.innerHTML = budgetTabPlaceholder();
      else content.innerHTML = packingTabPlaceholder();
      refreshIcons(body);
      bindContent();
      if (tab === 'budget') loadBudget(content);
      if (tab === 'packing') loadPacking(content);
      if (tab === 'plan') drawMap();
    };

    const persistDays = async (days, successMessage = 'Itinerary updated.') => {
      const updated = await api.patch(`/itineraries/${encodeURIComponent(trip.id)}`, { days });
      trip = updated;
      hero.innerHTML = tripHeader(trip);
      renderTab(activeTab);
      bindHero();
      refreshIcons(root);
      toast(successMessage, { type: 'success' });
    };

    const openActivityModal = (dayId, activity = null) => {
      const day = trip.days.find((item) => item.id === dayId);
      if (!day) return;
      const instance = modal({
        title: activity ? 'Edit activity' : `Add to ${formatDate(day.date, 'ddd, D MMM')}`,
        size: 'md',
        body: `
          <form id="activity-form" class="form-grid">
            <div class="field full"><label for="act-title">Title</label><input class="input" id="act-title" name="title" required maxlength="140" value="${escapeHtml(activity?.title || '')}" placeholder="e.g. Sunset walk at the ghats"></div>
            <div class="field"><label for="act-slot">Part of day</label><select class="select" id="act-slot" name="timeSlot">${SLOTS.map(([id, label]) => `<option value="${id}" ${(activity?.timeSlot || 'morning') === id ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
            <div class="field"><label for="act-time">Start time</label><input class="input" id="act-time" name="startTime" type="time" value="${escapeHtml(activity?.startTime || '09:00')}"></div>
            <div class="field"><label for="act-category">Category</label><input class="input" id="act-category" name="category" maxlength="40" value="${escapeHtml(activity?.category || 'sightseeing')}"></div>
            <div class="field"><label for="act-duration">Duration (minutes)</label><input class="input" id="act-duration" name="durationMin" type="number" min="10" max="720" step="5" value="${escapeHtml(activity?.durationMin || 90)}"></div>
            <div class="field"><label for="act-cost">Estimated cost (₹)</label><input class="input" id="act-cost" name="estCost" type="number" min="0" max="500000" step="50" value="${escapeHtml(activity?.estCost ?? 0)}"></div>
            <div class="field full"><label for="act-description">Description</label><textarea class="textarea" id="act-description" name="description" maxlength="800" placeholder="What will you do? Any booking or timing caveats?">${escapeHtml(activity?.description || '')}</textarea></div>
            <div class="form-error full" id="activity-error" role="alert"></div>
          </form>
        `,
        footer: `<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="save-activity">${icon('save')}${activity ? 'Save changes' : 'Add activity'}</button>`,
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#save-activity')?.addEventListener('click', async () => {
            const form = dialog.querySelector('#activity-form');
            const error = dialog.querySelector('#activity-error');
            error.textContent = '';
            const data = Object.fromEntries(new FormData(form).entries());
            if (!data.title.trim()) { error.textContent = 'Give the activity a title.'; return; }
            const button = dialog.querySelector('#save-activity');
            setButtonLoading(button, true);
            const nextActivity = {
              ...(activity || {}),
              timeSlot: data.timeSlot,
              startTime: data.startTime,
              title: data.title.trim(),
              description: data.description.trim(),
              category: data.category.trim() || 'sightseeing',
              durationMin: Number(data.durationMin) || 90,
              estCost: Number(data.estCost) || 0
            };
            const days = trip.days.map((row) => row.id !== dayId ? row : {
              ...row,
              activities: activity
                ? row.activities.map((item) => item.id === activity.id ? nextActivity : item)
                : [...(row.activities || []), nextActivity]
            });
            try {
              await persistDays(days, activity ? 'Activity updated.' : 'Activity added.');
              instance.close();
            } catch (requestError) {
              error.textContent = requestError.message;
              setButtonLoading(button, false);
            }
          });
        }
      });
    };

    const openDayModal = (dayId) => {
      const day = trip.days.find((item) => item.id === dayId);
      if (!day) return;
      const instance = modal({
        title: `Edit ${formatDate(day.date, 'ddd, D MMM')}`,
        size: 'sm',
        body: `
          <form id="day-form" class="stack-sm">
            <div class="field"><label for="day-title">Day title</label><input class="input" id="day-title" name="title" maxlength="140" value="${escapeHtml(day.title || '')}"></div>
            <div class="field"><label for="day-notes">Notes</label><textarea class="textarea" id="day-notes" name="notes" maxlength="1200">${escapeHtml(day.notes || '')}</textarea></div>
          </form>
        `,
        footer: `<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="save-day">${icon('save')}Save day</button>`,
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#save-day')?.addEventListener('click', async () => {
            const data = Object.fromEntries(new FormData(dialog.querySelector('#day-form')).entries());
            const days = trip.days.map((row) => row.id === dayId ? { ...row, title: data.title.trim() || row.title, notes: data.notes.trim() } : row);
            const button = dialog.querySelector('#save-day');
            setButtonLoading(button, true);
            try { await persistDays(days, 'Day updated.'); instance.close(); }
            catch (error) { toast(error.message, { type: 'error' }); setButtonLoading(button, false); }
          });
        }
      });
    };

    const openEditTrip = () => {
      const instance = modal({
        title: 'Edit trip details',
        size: 'md',
        body: `
          <form id="trip-form" class="form-grid">
            <div class="field full"><label for="trip-title">Trip title</label><input class="input" id="trip-title" name="title" required minlength="3" maxlength="120" value="${escapeHtml(trip.title)}"></div>
            <div class="field"><label for="trip-start">Start date</label><input class="input" id="trip-start" name="startDate" type="date" required value="${escapeHtml(trip.startDate)}"></div>
            <div class="field"><label for="trip-end">End date</label><input class="input" id="trip-end" name="endDate" type="date" required value="${escapeHtml(trip.endDate)}"></div>
            <div class="field"><label for="trip-travellers">Travellers</label><input class="input" id="trip-travellers" name="travellers" type="number" min="1" max="20" value="${escapeHtml(trip.travellers || 1)}"></div>
            <div class="field"><label for="trip-budget">Budget (₹)</label><input class="input" id="trip-budget" name="budget" type="number" min="0" step="100" value="${escapeHtml(trip.budget || 0)}"></div>
            <div class="field"><label for="trip-status">Status</label><select class="select" id="trip-status" name="status">${STATUS_OPTIONS.map((status) => `<option value="${status}" ${trip.status === status ? 'selected' : ''}>${escapeHtml(titleCase(status))}</option>`).join('')}</select></div>
            <div class="field full"><label for="trip-notes">Notes</label><textarea class="textarea" id="trip-notes" name="notes" maxlength="3000">${escapeHtml(trip.notes || '')}</textarea></div>
            <div class="form-error full" id="trip-error" role="alert"></div>
          </form>
        `,
        footer: `<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="save-trip">${icon('save')}Save trip</button>`,
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#save-trip')?.addEventListener('click', async () => {
            const form = dialog.querySelector('#trip-form');
            const error = dialog.querySelector('#trip-error');
            error.textContent = '';
            const data = Object.fromEntries(new FormData(form).entries());
            if (!data.title.trim()) { error.textContent = 'Give the trip a title.'; return; }
            if (data.endDate < data.startDate) { error.textContent = 'The end date must be on or after the start date.'; return; }
            const button = dialog.querySelector('#save-trip');
            setButtonLoading(button, true);
            try {
              trip = await api.patch(`/itineraries/${encodeURIComponent(trip.id)}`, {
                title: data.title.trim(),
                startDate: data.startDate,
                endDate: data.endDate,
                travellers: Number(data.travellers) || 1,
                budget: Number(data.budget) || 0,
                status: data.status,
                notes: data.notes.trim()
              });
              hero.innerHTML = tripHeader(trip);
              renderTab(activeTab);
              bindHero();
              refreshIcons(root);
              instance.close();
              toast('Trip details saved.', { type: 'success' });
            } catch (requestError) {
              error.textContent = requestError.message;
              setButtonLoading(button, false);
            }
          });
        }
      });
    };

    const openShare = async () => {
      let shared = Boolean(trip.isPublic);
      let shareUrl = trip.shareUrl || '';
      const instance = modal({
        title: 'Share this itinerary',
        size: 'md',
        body: `
          <p class="small muted">A shared itinerary is read-only. It shows the plan and estimated costs, never private account details or bookings.</p>
          <div class="card card-pad mt-2" id="share-state">
            <div class="between">
              <div>
                <h4>${shared ? 'Public link is on' : 'Public link is off'}</h4>
                <p class="tiny muted">${shared ? 'Anyone with the link can read this plan.' : 'Only you can see this plan.'}</p>
              </div>
              <label class="switch"><input type="checkbox" id="share-toggle" ${shared ? 'checked' : ''} aria-label="Enable public link"><span></span></label>
            </div>
            <div class="mt-2" id="share-link-wrap" ${shared ? '' : 'hidden'}>
              <label class="tiny muted" for="share-link">Read-only link</label>
              <div class="row" style="gap:6px"><input class="input" id="share-link" readonly value="${escapeHtml(shareUrl ? `${location.origin}${location.pathname}${shareUrl}` : '')}"><button class="btn btn-sm btn-soft" id="copy-share">${icon('copy')}Copy</button></div>
            </div>
          </div>
          <div class="data-note warn mt-2">${icon('info')} Sharing does not publish anything to a directory. Revoke it any time by switching the link off.</div>
        `,
        footer: '<button type="button" class="btn btn-ghost" data-close>Close</button>',
        onMount: (dialog) => {
          const toggle = dialog.querySelector('#share-toggle');
          const wrap = dialog.querySelector('#share-link-wrap');
          dialog.querySelector('[data-close]')?.addEventListener('click', instance.close);
          toggle?.addEventListener('change', async () => {
            const enable = toggle.checked;
            toggle.disabled = true;
            try {
              const data = enable
                ? await api.post(`/itineraries/${encodeURIComponent(trip.id)}/share`, { enabled: true })
                : await api.delete(`/itineraries/${encodeURIComponent(trip.id)}/share`);
              trip.isPublic = enable;
              trip.shareToken = data.shareToken || trip.shareToken;
              trip.shareUrl = data.shareUrl || trip.shareUrl;
              shareUrl = trip.shareUrl || '';
              wrap.hidden = !enable;
              if (enable && shareUrl) dialog.querySelector('#share-link').value = `${location.origin}${location.pathname}${shareUrl}`;
              hero.innerHTML = tripHeader(trip);
              bindHero();
              toast(enable ? 'Read-only link enabled.' : 'Sharing turned off.', { type: 'success' });
              refreshIcons(root);
            } catch (error) {
              toggle.checked = !enable;
              toast(error.message, { type: 'error' });
            } finally {
              toggle.disabled = false;
            }
          });
          dialog.querySelector('#copy-share')?.addEventListener('click', async () => {
            const input = dialog.querySelector('#share-link');
            if (!input?.value) return;
            try { await navigator.clipboard.writeText(input.value); toast('Link copied.', { type: 'success' }); }
            catch { input.select(); }
          });
        }
      });
    };

    const bindHero = () => {
      hero.querySelector('#edit-trip')?.addEventListener('click', openEditTrip);
      hero.querySelector('#edit-trip-notes')?.addEventListener('click', openEditTrip);
      hero.querySelector('#share-trip')?.addEventListener('click', openShare);
      hero.querySelector('#print-trip')?.addEventListener('click', () => window.print());
      hero.querySelector('#export-ics')?.addEventListener('click', async () => {
        try {
          await downloadFile(`/itineraries/${encodeURIComponent(trip.id)}/calendar.ics`, `${trip.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`);
          toast('Calendar file downloaded.', { type: 'success' });
        } catch (error) { toast(error.message, { type: 'error' }); }
      });
      hero.querySelector('#duplicate-trip')?.addEventListener('click', async () => {
        try {
          const copy = await api.post(`/itineraries/${encodeURIComponent(trip.id)}/duplicate`, {});
          toast('Trip duplicated.', { type: 'success' });
          navigate(`/itinerary/${copy.id}`);
        } catch (error) { toast(error.message, { type: 'error' }); }
      });
      hero.querySelector('#delete-trip')?.addEventListener('click', async () => {
        const confirmed = await confirmDialog({
          title: 'Delete this itinerary?',
          message: 'The plan, its days and its expenses will be removed. This cannot be undone.',
          confirmLabel: 'Delete itinerary',
          danger: true
        });
        if (!confirmed) return;
        try { await api.delete(`/itineraries/${encodeURIComponent(trip.id)}`); toast('Itinerary deleted.', { type: 'success' }); navigate('/trips'); }
        catch (error) { toast(error.message, { type: 'error' }); }
      });
      refreshIcons(hero);
    };

    const bindContent = () => {
      body.querySelectorAll('[data-tab]').forEach((button) => button.addEventListener('click', () => {
        replaceQuery({ tab: button.dataset.tab });
        renderTab(button.dataset.tab);
      }));
      body.querySelector('#edit-trip-notes')?.addEventListener('click', openEditTrip);
      body.onclick = async (event) => {
        const add = event.target.closest('[data-add-activity]');
        if (add) { openActivityModal(add.dataset.addActivity); return; }
        const editDay = event.target.closest('[data-edit-day]');
        if (editDay) { openDayModal(editDay.dataset.editDay); return; }
        const editActivity = event.target.closest('[data-edit-activity]');
        if (editActivity) {
          const day = trip.days.find((row) => row.id === editActivity.dataset.day);
          const activity = day?.activities.find((row) => row.id === editActivity.dataset.editActivity);
          if (day && activity) openActivityModal(day.id, activity);
          return;
        }
        const removeActivity = event.target.closest('[data-delete-activity]');
        if (removeActivity) {
          const dayId = removeActivity.dataset.day;
          const activityId = removeActivity.dataset.deleteActivity;
          const confirmed = await confirmDialog({ title: 'Remove this activity?', message: 'The rest of the day stays as it is.', confirmLabel: 'Remove', danger: true });
          if (!confirmed) return;
          const days = trip.days.map((row) => row.id === dayId ? { ...row, activities: row.activities.filter((item) => item.id !== activityId) } : row);
          try { await persistDays(days, 'Activity removed.'); } catch (error) { toast(error.message, { type: 'error' }); }
          return;
        }
        const move = event.target.closest('[data-move-up], [data-move-down]');
        if (move) {
          const dayId = move.dataset.day;
          const index = Number(move.dataset.moveUp ?? move.dataset.moveDown);
          const direction = move.dataset.moveUp !== undefined ? -1 : 1;
          const day = trip.days.find((row) => row.id === dayId);
          if (!day) return;
          const next = [...day.activities];
          const target = index + direction;
          if (target < 0 || target >= next.length) return;
          [next[index], next[target]] = [next[target], next[index]];
          const days = trip.days.map((row) => row.id === dayId ? { ...row, activities: next } : row);
          try { await persistDays(days, 'Order updated.'); } catch (error) { toast(error.message, { type: 'error' }); }
        }
      };
    };

    const loadBudget = async (host) => {
      try {
        const [summary, tripDetail] = await Promise.all([
          api.get(`/trips/${encodeURIComponent(trip.id)}/budget`),
          Promise.resolve(trip)
        ]);
        host.innerHTML = `
          <div class="summary-grid" style="grid-template-columns:repeat(4,1fr)">
            <div class="summary-tile"><span class="label">Trip budget</span><div class="value">${summary.budget ? inr(summary.budget) : '—'}</div></div>
            <div class="summary-tile"><span class="label">Estimated</span><div class="value">${inr(summary.estimated)}</div></div>
            <div class="summary-tile"><span class="label">Actual logged</span><div class="value">${inr(summary.actual)}</div></div>
            <div class="summary-tile"><span class="label">${summary.remaining === null ? 'Remaining' : 'Remaining budget'}</span><div class="value" style="color:${summary.remaining !== null && summary.remaining < 0 ? 'var(--danger)' : 'inherit'}">${summary.remaining === null ? '—' : inr(summary.remaining)}</div></div>
          </div>
          <div class="split mt-3" style="grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);align-items:start">
            <div class="card card-pad">
              <div class="between"><h3>Where the money goes</h3><button type="button" class="btn btn-sm btn-primary" id="add-expense">${icon('plus')}Add expense</button></div>
              <p class="tiny muted">Estimated costs come from the plan. Actual entries are yours. No live prices are fetched.</p>
              <div class="chart-box mt-2" style="height:260px"><canvas id="expense-chart" aria-label="Estimated versus actual spend by category"></canvas></div>
              <div class="chart-legend row small muted"><span>${icon('square')} Planned / estimated</span><span>${icon('square')} Actual logged</span></div>
              <div class="mt-3">
                ${(summary.expenses || []).length ? summary.expenses.map((expense) => `
                  <div class="expense-row" data-expense="${escapeHtml(expense.id)}">
                    <span class="icon-disc sm">${icon(expense.kind === 'estimated' ? 'calculator' : 'receipt')}</span>
                    <div><div class="desc">${escapeHtml(expense.description)}</div><div class="meta">${escapeHtml(titleCase(expense.category))} · ${escapeHtml(formatDate(expense.date || expense.expenseDate, 'D MMM YYYY'))} · ${expense.kind === 'estimated' ? 'estimated' : 'actual'}</div></div>
                    <span class="expense-amount">${inr(expense.amount)}</span>
                    <button type="button" class="icon-btn" data-delete-expense="${escapeHtml(expense.id)}" aria-label="Delete expense">${icon('trash-2')}</button>
                  </div>
                `).join('') : '<p class="muted small">No expenses logged yet. The plan\'s estimated activity costs are separate from this ledger.</p>'}
              </div>
            </div>
            <aside class="stack">
              <div class="card card-pad">
                <span class="eyebrow no-rule">Per person</span>
                <div class="budget-total">${inr(summary.perTraveller)}</div>
                <p class="tiny muted">Across ${trip.travellers} travellers · ${inr(summary.perDay)} per day</p>
                <div class="budget-bars mt-2">
                  ${(summary.byCategory || []).map((row) => {
                    const total = row.estimated + row.actual;
                    const width = summary.committed ? Math.round((total / summary.committed) * 100) : 0;
                    return `<div class="budget-bar"><div class="labels"><span>${escapeHtml(titleCase(row.category))}</span><span>${inr(total)} · ${width}%</span></div><div class="bar"><div class="fill" style="width:${width}%"></div></div></div>`;
                  }).join('') || '<p class="muted small">Nothing logged yet.</p>'}
                </div>
              </div>
              <div class="data-note">${icon('info')} ${escapeHtml(summary.note || '')}</div>
              <div class="note-panel"><h4>Budget discipline</h4><p>Log actuals as you spend. Keep the estimated line for the original plan. A negative remaining number is a warning, not a failure — adjust the plan or the budget.</p></div>
            </aside>
          </div>
        `;
        refreshIcons(host);
        if (window.Chart) {
          spendBar(host.querySelector('#expense-chart'), summary.chart.labels.map(titleCase), summary.chart.estimated, summary.chart.actual);
        }
        host.querySelector('#add-expense')?.addEventListener('click', () => openExpenseModal(summary));
        host.addEventListener('click', async (event) => {
          const remove = event.target.closest('[data-delete-expense]');
          if (!remove) return;
          const confirmed = await confirmDialog({ title: 'Delete this expense?', message: 'The summary will be recalculated.', confirmLabel: 'Delete', danger: true });
          if (!confirmed) return;
          try { await api.delete(`/expenses/${encodeURIComponent(remove.dataset.deleteExpense)}`); toast('Expense deleted.', { type: 'success' }); loadBudget(host); }
          catch (error) { toast(error.message, { type: 'error' }); }
        });
      } catch (error) {
        host.innerHTML = errorState(error, { retryId: 'budget-retry' });
        host.querySelector('#budget-retry')?.addEventListener('click', () => loadBudget(host));
      }
    };

    const openExpenseModal = (summary) => {
      const instance = modal({
        title: 'Add an expense',
        size: 'sm',
        body: `
          <form id="expense-form" class="stack-sm">
            <div class="field"><label for="exp-desc">Description</label><input class="input" id="exp-desc" name="description" required maxlength="160" placeholder="e.g. Rafting deposit"></div>
            <div class="form-grid">
              <div class="field"><label for="exp-amount">Amount (₹)</label><input class="input" id="exp-amount" name="amount" type="number" min="1" step="1" required></div>
              <div class="field"><label for="exp-category">Category</label><select class="select" id="exp-category" name="category">${EXPENSE_CATEGORIES.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select></div>
              <div class="field"><label for="exp-date">Date</label><input class="input" id="exp-date" name="expenseDate" type="date" value="${todayIso()}" required></div>
              <div class="field"><label for="exp-kind">Type</label><select class="select" id="exp-kind" name="kind"><option value="actual">Actual spend</option><option value="estimated">Estimated</option></select></div>
            </div>
            <div class="form-error" id="expense-error" role="alert"></div>
          </form>
        `,
        footer: `<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="save-expense">${icon('plus')}Add expense</button>`,
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#save-expense')?.addEventListener('click', async () => {
            const form = dialog.querySelector('#expense-form');
            const error = dialog.querySelector('#expense-error');
            error.textContent = '';
            const data = Object.fromEntries(new FormData(form).entries());
            if (!data.description.trim()) { error.textContent = 'Describe the expense.'; return; }
            if (!(Number(data.amount) > 0)) { error.textContent = 'Enter an amount above zero.'; return; }
            const button = dialog.querySelector('#save-expense');
            setButtonLoading(button, true);
            try {
              await api.post(`/trips/${encodeURIComponent(trip.id)}/expenses`, {
                description: data.description.trim(),
                amount: Number(data.amount),
                category: data.category,
                expenseDate: data.expenseDate,
                kind: data.kind
              });
              instance.close();
              toast('Expense logged.', { type: 'success' });
              const host = body.querySelector('#budget-panel');
              if (host) loadBudget(host);
            } catch (requestError) { error.textContent = requestError.message; setButtonLoading(button, false); }
          });
        }
      });
    };

    const loadPacking = async (host) => {
      const panel = host.querySelector('#packing-panel');
      try {
        const lists = await api.get('/packing/lists');
        const matching = (lists || []).filter((list) => list.itineraryId === trip.id);
        const list = matching[0] || null;
        panel.innerHTML = `
          <div class="split" style="grid-template-columns:minmax(0,1.1fr) minmax(0,.7fr);align-items:start">
            <div class="card card-pad">
              <div class="between">
                <div><span class="eyebrow no-rule">Packing for this trip</span><h3>${escapeHtml(list?.name || 'No packing list yet')}</h3></div>
                ${list ? `<div class="progress-ring" style="--p:${list.progress}" title="${list.progress}% packed"><span>${list.progress}%</span></div>` : ''}
              </div>
              ${list ? `
                <p class="small muted">${list.itemCount} items · ${list.packedCount} packed</p>
                <div class="checklist mt-2">
                  ${(list.items || []).map((item) => `
                    <div class="check-item ${item.isPacked ? 'done' : ''}" data-pack-item="${escapeHtml(item.id)}">
                      <input type="checkbox" id="pack-${escapeHtml(item.id)}" data-toggle-pack="${escapeHtml(item.id)}" ${item.isPacked ? 'checked' : ''}>
                      <label for="pack-${escapeHtml(item.id)}">${escapeHtml(item.label)}</label>
                      <span class="qty">×${item.quantity}</span>
                      <button type="button" class="icon-btn" data-remove-pack="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.label)}">${icon('x')}</button>
                    </div>
                  `).join('')}
                </div>
                <button type="button" class="btn btn-sm btn-ghost mt-2" id="reset-packing">${icon('rotate-ccw')}Reset ticks</button>
              ` : `<p class="small muted mt-1">Generate a checklist tuned to ${escapeHtml(trip.destinationName || 'this trip')}, the season and the trip type. You can tick items off and edit the list later.</p><button type="button" class="btn btn-primary mt-2" id="generate-packing">${icon('sparkles')}Generate a packing list</button>`}
            </div>
            <aside class="stack">
              <div class="note-panel"><h4>Pack for the terrain, not the postcard</h4><p>Hill mornings are cold even in summer. Monsoon trips need dry bags. Temples and gurudwaras often ask for covered shoulders and heads. Add documents, medicines and a power bank before you leave.</p></div>
              <a class="btn btn-ghost btn-block" href="#/packing">${icon('list-checks')}Open all packing lists</a>
            </aside>
          </div>
        `;
        refreshIcons(panel);
        const reload = async () => {
          const next = await api.get('/packing/lists');
          const latest = (next || []).find((row) => row.id === list?.id);
          if (latest) {
            const index = matching.findIndex((row) => row.id === latest.id);
            matching[index] = latest;
          }
          loadPacking(host);
        };
        panel.querySelector('#generate-packing')?.addEventListener('click', async () => {
          const days = trip.days?.length || Math.max(1, nightsBetween(trip.startDate, trip.endDate) + 1);
          try {
            await api.post('/packing/generate', { destinationId: trip.destinationId || undefined, itineraryId: trip.id, days, startDate: trip.startDate, name: `${trip.title} packing`, tripType: 'leisure' });
            toast('Packing list generated.', { type: 'success' });
            loadPacking(host);
          } catch (error) { toast(error.message, { type: 'error' }); }
        });
        panel.querySelector('#reset-packing')?.addEventListener('click', async () => {
          try { await api.post(`/packing/lists/${list.id}/reset`, {}); toast('Checklist reset.', { type: 'success' }); loadPacking(host); }
          catch (error) { toast(error.message, { type: 'error' }); }
        });
        panel.addEventListener('change', async (event) => {
          const toggle = event.target.closest('[data-toggle-pack]');
          if (!toggle) return;
          try { await api.patch(`/packing/items/${toggle.dataset.togglePack}`, { isPacked: toggle.checked }); loadPacking(host); }
          catch (error) { toggle.checked = !toggle.checked; toast(error.message, { type: 'error' }); }
        });
        panel.addEventListener('click', async (event) => {
          const remove = event.target.closest('[data-remove-pack]');
          if (!remove) return;
          try { await api.delete(`/packing/items/${remove.dataset.removePack}`); loadPacking(host); }
          catch (error) { toast(error.message, { type: 'error' }); }
        });
        panel.querySelector('#add-pack-item')?.addEventListener('click', () => {});
      } catch (error) {
        panel.innerHTML = errorState(error, { retryId: 'packing-retry' });
        panel.querySelector('#packing-retry')?.addEventListener('click', () => loadPacking(host));
      }
    };

    try {
      await loadTrip();
    } catch (error) {
      hero.innerHTML = errorState(error, { retryId: 'itinerary-retry' });
      hero.querySelector('#itinerary-retry')?.addEventListener('click', () => { hero.innerHTML = inlineLoader('Retrying…'); loadTrip().catch((e) => { hero.innerHTML = errorState(e); }); });
    }
  }
};

register('/itinerary/:id', itineraryPage, { auth: true });
