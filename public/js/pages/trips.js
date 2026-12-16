import { apiFetch, requireSession } from '../api.js';
import { renderInto } from '../itinerary-view.js';
import {
  append,
  copyText,
  el,
  formatDate,
  setAlert,
  setButtonLoading,
  showToast,
  tripShareUrl
} from '../ui.js';

const state = {
  page: 1,
  limit: 12,
  trips: [],
  meta: { total: 0, publicTotal: 0, hasMore: false },
  loading: false,
  activeTrip: null
};

let elements = null;

function redirectToLogin() {
  const next = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

function updateStats() {
  elements.total.textContent = String(state.meta.total || 0);
  elements.publicTotal.textContent = String(state.meta.publicTotal || 0);
}

function updateShareBadge(trip) {
  const card = elements.grid.querySelector(`[data-trip-id="${trip.id}"]`);
  const badge = card?.querySelector('[data-share-badge]');
  if (badge) {
    badge.textContent = trip.isPublic ? 'Shared' : 'Private';
    badge.className = `trip-badge ${trip.isPublic ? 'trip-badge-public' : 'trip-badge-private'}`;
  }
}

function createTripCard(trip) {
  const card = el('article', 'trip-card');
  card.dataset.tripId = String(trip.id);

  const top = el('div', 'trip-card-top');
  const monogram = el('span', 'trip-monogram', String(trip.destination || 'Y').slice(0, 1).toUpperCase());
  monogram.setAttribute('aria-hidden', 'true');
  const badge = el('span', `trip-badge ${trip.isPublic ? 'trip-badge-public' : 'trip-badge-private'}`, trip.isPublic ? 'Shared' : 'Private');
  badge.dataset.shareBadge = '';
  append(top, monogram, badge);

  const title = el('h2', 'trip-card-title', trip.title);
  const place = el('p', 'trip-card-place', `${trip.destination}${trip.state && trip.state !== trip.destination ? `, ${trip.state}` : ''}`);
  const meta = el('div', 'trip-card-meta');
  append(
    meta,
    el('span', '', `${trip.daysCount} ${trip.daysCount === 1 ? 'day' : 'days'}`),
    el('span', '', `Saved ${formatDate(trip.createdAt)}`)
  );

  const actions = el('div', 'trip-card-actions');
  const open = el('button', 'btn btn-ghost btn-sm', 'Open itinerary');
  open.type = 'button';
  open.addEventListener('click', () => openTrip(trip.id));
  actions.append(open);

  append(card, top, title, place, meta, actions);
  return card;
}

function renderTrips() {
  const cards = state.trips.map(createTripCard);
  elements.grid.replaceChildren(...cards);
  elements.empty.hidden = state.trips.length > 0;
  elements.loadMore.hidden = !state.meta.hasMore;
  updateStats();
}

async function loadTrips({ reset = false } = {}) {
  if (state.loading) return;
  state.loading = true;
  if (reset) {
    state.page = 1;
    state.trips = [];
    elements.grid.replaceChildren();
    elements.empty.hidden = true;
    elements.loadMore.hidden = true;
    elements.loading.hidden = false;
    elements.alert.hidden = true;
  }

  try {
    const payload = await apiFetch(`/api/trips?page=${state.page}&limit=${state.limit}`);
    state.meta = payload.meta;
    state.trips = reset ? payload.trips : [...state.trips, ...payload.trips];
    renderTrips();
  } catch (error) {
    if (error.status === 401) {
      redirectToLogin();
      return;
    }
    if (!reset) state.page = Math.max(1, state.page - 1);
    setAlert(elements.alert, error.message || 'Could not load your trips. Please try again.');
    if (reset) elements.empty.hidden = true;
  } finally {
    state.loading = false;
    elements.loading.hidden = true;
    elements.loadMore.disabled = false;
  }
}

function setDialogSharing(trip) {
  elements.publicToggle.checked = Boolean(trip.isPublic);
  elements.publicToggle.disabled = false;
  elements.publicLabel.textContent = trip.isPublic ? 'Public share link is on' : 'Public share link is off';
  elements.copyShare.disabled = !trip.isPublic;
  elements.deleteTrip.disabled = false;
}

async function openTrip(id) {
  const summary = state.trips.find((trip) => trip.id === id);
  if (!summary) return;

  elements.dialog.showModal();
  elements.dialogTitle.textContent = summary.title;
  elements.publicToggle.checked = Boolean(summary.isPublic);
  elements.publicToggle.disabled = true;
  elements.copyShare.disabled = true;
  elements.deleteTrip.disabled = true;
  elements.publicLabel.textContent = 'Loading sharing settings…';
  elements.dialogContent.replaceChildren(
    el('div', 'shared-loading shared-loading-small', 'Loading your itinerary…')
  );

  try {
    const payload = await apiFetch(`/api/trips/${id}`);
    state.activeTrip = payload.trip;
    elements.dialogTitle.textContent = payload.trip.title;
    setDialogSharing(payload.trip);
    renderInto(elements.dialogContent, payload.trip.itinerary);
  } catch (error) {
    if (error.status === 401) {
      redirectToLogin();
      return;
    }
    const message = el('div', 'form-alert form-alert-error', error.message || 'Could not open this trip.');
    elements.dialogContent.replaceChildren(message);
  }
}

function closeDialog() {
  elements.dialog.close();
  state.activeTrip = null;
  elements.dialogContent.replaceChildren();
}

export async function init() {
  elements = {
    grid: document.getElementById('trips-grid'),
    empty: document.getElementById('trips-empty'),
    loading: document.getElementById('trips-loading'),
    loadMore: document.getElementById('load-more'),
    total: document.getElementById('trip-total'),
    publicTotal: document.getElementById('trip-public-total'),
    alert: document.getElementById('trips-alert'),
    dialog: document.getElementById('trip-dialog'),
    dialogTitle: document.getElementById('trip-dialog-title'),
    dialogContent: document.getElementById('trip-dialog-content'),
    publicToggle: document.getElementById('trip-public-toggle'),
    publicLabel: document.getElementById('trip-public-label'),
    copyShare: document.getElementById('copy-share'),
    deleteTrip: document.getElementById('delete-trip'),
    dialogClose: document.getElementById('trip-dialog-close')
  };
  if (!elements.grid) return;

  try {
    const user = await requireSession();
    if (!user) return;
  } catch (error) {
    setAlert(elements.alert, error.message || 'Could not check your session. Please refresh.');
    return;
  }

  await loadTrips({ reset: true });

  elements.loadMore.addEventListener('click', () => {
    if (state.loading) return;
    elements.loadMore.disabled = true;
    state.page += 1;
    loadTrips();
  });

  elements.dialogClose.addEventListener('click', closeDialog);
  elements.dialog.addEventListener('click', (event) => {
    if (event.target === elements.dialog) closeDialog();
  });
  elements.dialog.addEventListener('close', () => {
    state.activeTrip = null;
    elements.dialogContent.replaceChildren();
  });

  elements.publicToggle.addEventListener('change', async () => {
    const trip = state.activeTrip;
    if (!trip) return;
    const nextValue = elements.publicToggle.checked;
    elements.publicToggle.disabled = true;
    try {
      const payload = await apiFetch(`/api/trips/${trip.id}`, {
        method: 'PATCH',
        body: { isPublic: nextValue }
      });
      const wasPublic = trip.isPublic;
      Object.assign(trip, payload.trip);
      const index = state.trips.findIndex((item) => item.id === trip.id);
      if (index !== -1) Object.assign(state.trips[index], payload.trip);
      if (wasPublic !== trip.isPublic) {
        state.meta.publicTotal = Math.max(0, state.meta.publicTotal + (trip.isPublic ? 1 : -1));
      }
      setDialogSharing(trip);
      updateShareBadge(trip);
      updateStats();
      showToast(trip.isPublic ? 'Public share link turned on.' : 'Public share link turned off.');
    } catch (error) {
      if (error.status === 401) {
        redirectToLogin();
        return;
      }
      elements.publicToggle.checked = trip.isPublic;
      showToast(error.message || 'Could not update sharing.', 'error');
    } finally {
      elements.publicToggle.disabled = false;
    }
  });

  elements.copyShare.addEventListener('click', async () => {
    const trip = state.activeTrip;
    if (!trip?.isPublic) return;
    try {
      await copyText(tripShareUrl(trip.publicId));
      showToast('Share link copied.');
    } catch {
      showToast('Could not copy the link. Please copy it from the address bar after opening it.', 'error');
    }
  });

  elements.deleteTrip.addEventListener('click', async () => {
    const trip = state.activeTrip;
    if (!trip) return;
    const confirmed = window.confirm(
      `Delete “${trip.title}”? This also turns off its share link and cannot be undone.`
    );
    if (!confirmed) return;

    setButtonLoading(elements.deleteTrip, true, 'Deleting…');
    try {
      await apiFetch(`/api/trips/${trip.id}`, { method: 'DELETE' });
      state.trips = state.trips.filter((item) => item.id !== trip.id);
      state.meta.total = Math.max(0, state.meta.total - 1);
      if (trip.isPublic) state.meta.publicTotal = Math.max(0, state.meta.publicTotal - 1);
      renderTrips();
      closeDialog();
      showToast('Trip deleted.');
    } catch (error) {
      if (error.status === 401) {
        redirectToLogin();
        return;
      }
      showToast(error.message || 'Could not delete this trip.', 'error');
    } finally {
      setButtonLoading(elements.deleteTrip, false);
    }
  });
}
