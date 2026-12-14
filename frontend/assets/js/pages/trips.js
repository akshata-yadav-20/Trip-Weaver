/* My Trips: itineraries, saved journeys and saved stays */

import { api } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate } from '../lib/router.js';
import {
  escapeHtml, icon, inr, formatDate, formatDateRange, formatDateShort,
  refreshIcons, statusBadge, titleCase, imageFallback, todayIso, addDaysIso
} from '../lib/utils.js';
import { pageHero, errorState, toast, modal, confirmDialog, inlineLoader, emptyState, setButtonLoading } from '../lib/ui.js';
import { tripCard, hotelCard } from '../components/cards.js';
import { openHotelBooking, quickPartnerRedirect } from '../lib/booking.js';

const FILTERS = [
  ['upcoming', 'Upcoming'],
  ['all', 'All trips'],
  ['planning', 'Planning'],
  ['completed', 'Completed']
];

export const tripsPage = {
  title: 'My trips — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Your journeys',
        title: 'Trips you are growing, not just wishlists.',
        lede: 'Every itinerary is editable: days, activities, budgets, packing lists and shared links. Plans stay private until you explicitly share them.',
        actions: `<button class="btn btn-primary" id="new-trip">${icon('plus')}New trip</button><a class="btn btn-ghost" href="#/planner">${icon('wand-sparkles')}Draft with AI</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="between mb-3" style="flex-wrap:wrap;gap:10px">
            <div class="segmented" role="group" aria-label="Filter trips">
              ${FILTERS.map(([id, label], index) => `<button type="button" data-filter="${id}" class="${index === 0 ? 'active' : ''}">${escapeHtml(label)}</button>`).join('')}
            </div>
            <p class="tiny muted">${icon('info')} All costs are planning estimates. Bookings always happen on a partner site.</p>
          </div>
          <div id="trips-host">${inlineLoader('Loading your trips…')}</div>
          <div class="section-head mt-4"><div><span class="eyebrow">Saved for later</span><h2>Journeys you bookmarked</h2><p>Saved corridors keep their estimate at the time you saved them. Re-run the comparison when your dates firm up.</p></div></div>
          <div id="saved-routes-host"></div>
          <div class="section-head mt-4"><div><span class="eyebrow">Stays</span><h2>Saved stay styles</h2><p>These are demonstration property styles, not live listings. The partner button opens a real search.</p></div></div>
          <div id="saved-hotels-host"></div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#trips-host');
    const routesHost = root.querySelector('#saved-routes-host');
    const hotelsHost = root.querySelector('#saved-hotels-host');
    let trips = [];
    let saved = { routes: [], hotels: [] };
    let filter = 'upcoming';

    const renderTrips = () => {
      const today = todayIso();
      let rows = trips;
      if (filter === 'upcoming') rows = trips.filter((trip) => trip.endDate >= today && trip.status !== 'cancelled');
      if (filter === 'planning') rows = trips.filter((trip) => trip.status === 'planning');
      if (filter === 'completed') rows = trips.filter((trip) => trip.status === 'completed');
      if (!rows.length) {
        host.innerHTML = emptyState({
          iconName: 'luggage',
          title: filter === 'upcoming' ? 'No upcoming trips' : 'Nothing in this view',
          body: filter === 'upcoming' ? 'Create a trip manually, or let the planner draft one from a sentence.' : 'Try another filter, or start a new trip.',
          action: { label: 'Plan a new trip', href: '#/planner' }
        });
        return;
      }
      host.innerHTML = `<div class="grid-3">${rows.map((trip) => tripCard(trip)).join('')}</div>`;
      refreshIcons(host);
    };

    const loadSaved = async () => {
      try {
        saved = await api.get('/profile/saved');
        const routes = saved.routes || [];
        routesHost.innerHTML = routes.length ? `
          <div class="grid-3">
            ${routes.map((route) => `
              <div class="card card-pad">
                <div class="between"><span class="tag">${escapeHtml(titleCase(route.mode || 'journey'))}</span>${statusBadge('ESTIMATED', 'Fare estimated')}</div>
                <h3 class="mt-1" style="font-size:1rem">${escapeHtml(titleCase(route.origin || 'Origin'))} → ${escapeHtml(titleCase(route.destination || 'Destination'))}</h3>
                <p class="small muted">${escapeHtml(formatDate(route.travelDate, 'ddd, D MMM YYYY'))} · ${escapeHtml(titleCase(route.priority || 'balanced'))} priority</p>
                <div class="summary-grid mt-2" style="grid-template-columns:1fr 1fr">
                  <div class="summary-tile"><span class="label">Fare</span><div class="value sm">${route.fare ? inr(route.fare) : '—'}</div></div>
                  <div class="summary-tile"><span class="label">Duration</span><div class="value sm">${route.durationMin ? `${Math.round(route.durationMin / 60)}h ${route.durationMin % 60}m` : '—'}</div></div>
                </div>
                <div class="row mt-2">
                  <a class="btn btn-sm btn-primary" href="#/routes?origin=${encodeURIComponent(route.origin || '')}&destination=${encodeURIComponent(route.destination || '')}&date=${encodeURIComponent(route.travelDate || '')}&autorun=1">${icon('route')}Re-run</a>
                  <button type="button" class="btn btn-sm btn-ghost" data-delete-saved-route="${escapeHtml(route.id)}">${icon('trash-2')}Remove</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `<div class="data-note">${icon('bookmark')} No saved journeys yet. Compare routes and use “Save” on an option you like.</div>`;
        const hotels = saved.hotels || [];
        hotelsHost.innerHTML = hotels.length ? `<div class="grid-3">${hotels.filter((row) => row.hotel).map((row) => hotelCard(row.hotel, { saved: true })).join('')}</div>` : `<div class="data-note">${icon('heart')} No saved stay styles yet. Browse stays and tap the heart.</div>`;
        refreshIcons(routesHost);
        refreshIcons(hotelsHost);
      } catch (error) {
        routesHost.innerHTML = `<div class="data-note warn">${icon('alert-triangle')} ${escapeHtml(error.message)}</div>`;
        hotelsHost.innerHTML = '';
      }
    };

    const openNewTrip = async () => {
      let destinations = [];
      try {
        const data = await api.get('/destinations?limit=48', { auth: false });
        destinations = data.items || [];
      } catch { destinations = []; }
      const instance = modal({
        title: 'Start a new trip',
        size: 'md',
        body: `
          <form id="new-trip-form" class="form-grid">
            <div class="field full"><label for="new-trip-title">Trip title</label><input class="input" id="new-trip-title" name="title" required minlength="3" maxlength="120" placeholder="e.g. Slow week in Udaipur"></div>
            <div class="field full"><label for="new-trip-destination">Destination <span class="optional">optional</span></label><select class="select" id="new-trip-destination" name="destinationId"><option value="">Not decided yet</option>${destinations.map((destination) => `<option value="${escapeHtml(destination.id)}">${escapeHtml(destination.name)} · ${escapeHtml(destination.stateName)}</option>`).join('')}</select></div>
            <div class="field"><label for="new-trip-start">Start date</label><input class="input" id="new-trip-start" name="startDate" type="date" required value="${addDaysIso(todayIso(), 21)}"></div>
            <div class="field"><label for="new-trip-end">End date</label><input class="input" id="new-trip-end" name="endDate" type="date" required value="${addDaysIso(todayIso(), 23)}"></div>
            <div class="field"><label for="new-trip-travellers">Travellers</label><input class="input" id="new-trip-travellers" name="travellers" type="number" min="1" max="20" value="2"></div>
            <div class="field"><label for="new-trip-budget">Budget (₹)</label><input class="input" id="new-trip-budget" name="budget" type="number" min="0" step="500" value="20000"></div>
            <div class="form-error full" id="new-trip-error" role="alert"></div>
          </form>
        `,
        footer: `<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="create-trip">${icon('plus')}Create trip</button>`,
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#create-trip')?.addEventListener('click', async () => {
            const form = dialog.querySelector('#new-trip-form');
            const error = dialog.querySelector('#new-trip-error');
            error.textContent = '';
            const data = Object.fromEntries(new FormData(form).entries());
            if (!data.title.trim()) { error.textContent = 'Give the trip a title.'; return; }
            if (data.endDate < data.startDate) { error.textContent = 'The end date must be on or after the start date.'; return; }
            const button = dialog.querySelector('#create-trip');
            setButtonLoading(button, true);
            try {
              const trip = await api.post('/itineraries', {
                title: data.title.trim(),
                destinationId: data.destinationId || null,
                startDate: data.startDate,
                endDate: data.endDate,
                travellers: Number(data.travellers) || 1,
                budget: Number(data.budget) || 0,
                status: 'planning',
                dataSource: 'USER',
                notes: ''
              });
              instance.close();
              toast('Trip created. Add your first day.', { type: 'success' });
              navigate(`/itinerary/${trip.id}`);
            } catch (requestError) { error.textContent = requestError.message; setButtonLoading(button, false); }
          });
        }
      });
    };

    root.querySelector('#new-trip')?.addEventListener('click', openNewTrip);
    root.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
      filter = button.dataset.filter;
      root.querySelectorAll('[data-filter]').forEach((item) => item.classList.toggle('active', item === button));
      renderTrips();
    }));

    host.addEventListener('click', async (event) => {
      const duplicate = event.target.closest('[data-duplicate-trip]');
      if (duplicate) {
        try {
          const copy = await api.post(`/itineraries/${encodeURIComponent(duplicate.dataset.duplicateTrip)}/duplicate`, {});
          trips.push(copy);
          renderTrips();
          toast('Trip duplicated.', { type: 'success' });
        } catch (error) { toast(error.message, { type: 'error' }); }
      }
    });

    routesHost.addEventListener('click', async (event) => {
      const remove = event.target.closest('[data-delete-saved-route]');
      if (!remove) return;
      try {
        await api.delete(`/profile/saved/routes/${encodeURIComponent(remove.dataset.deleteSavedRoute)}`);
        toast('Saved journey removed.', { type: 'success' });
        loadSaved();
      } catch (error) { toast(error.message, { type: 'error' }); }
    });

    hotelsHost.addEventListener('click', async (event) => {
      const remove = event.target.closest('[data-save-hotel]');
      if (remove) {
        const hotelId = remove.dataset.saveHotel;
        const row = (saved.hotels || []).find((item) => item.hotelId === hotelId || item.hotel?.id === hotelId);
        if (!row) return;
        try {
          await api.delete(`/profile/saved/hotels/${encodeURIComponent(row.id)}`);
          store.markSaved('hotels', hotelId, false);
          toast('Saved stay removed.', { type: 'success' });
          loadSaved();
        } catch (error) { toast(error.message, { type: 'error' }); }
        return;
      }
      const book = event.target.closest('[data-book-hotel]');
      if (book) {
        openHotelBooking({ hotelName: book.dataset.hotelName, destinationName: book.dataset.destination, entityId: book.dataset.bookHotel });
      }
    });

    try {
      const [tripData] = await Promise.all([api.get('/itineraries'), store.loadSaved()]);
      trips = tripData || [];
      renderTrips();
      loadSaved();
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'trips-retry' });
      host.querySelector('#trips-retry')?.addEventListener('click', () => { host.innerHTML = inlineLoader('Retrying…'); tripsPage.mount(ctx, root); });
    }
  }
};

register('/trips', tripsPage, { auth: true });
