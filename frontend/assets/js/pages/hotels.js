/* Demonstration stay styles with external partner hand-off */

import { api, queryString } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, replaceQuery, navigate, parseLocation } from '../lib/router.js';
import { escapeHtml, icon, inr, refreshIcons, formatDate, todayIso, addDaysIso, statusBadge } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast, skeletonCards } from '../lib/ui.js';
import { hotelCard } from '../components/cards.js';
import { openHotelBooking } from '../lib/booking.js';

const TYPES = [
  ['', 'Any stay style'],
  ['heritage', 'Heritage'],
  ['boutique', 'Boutique'],
  ['homestay', 'Homestay'],
  ['resort', 'Resort'],
  ['guesthouse', 'Guesthouse'],
  ['lodge', 'Lodge'],
  ['hostel', 'Hostel']
];

const AMENITIES = [
  ['', 'Any amenity'],
  ['Breakfast', 'Breakfast'],
  ['Wi-Fi', 'Wi-Fi'],
  ['Pool', 'Pool'],
  ['Parking', 'Parking'],
  ['Air conditioning', 'Air conditioning']
];

export const hotelsPage = {
  title: 'Stays across India — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Stays',
        title: 'Find the right kind of stay, then book where it is real.',
        lede: 'Browse curated stay styles for each destination. Every property here is demonstration content with an indicative rate — no invented star ratings, no live inventory. The partner search is where availability lives.',
        actions: `<a class="btn btn-ghost" href="#/explore">${icon('compass')}Explore destinations</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card filter-panel">
            <form id="hotel-filters" class="filter-bar" style="grid-template-columns:1.3fr 1fr 1fr 1fr auto">
              <div class="field"><label for="hotel-q">Search</label><input class="input" id="hotel-q" name="q" type="search" placeholder="Stay, area or destination" value="${escapeHtml('')}"></div>
              <div class="field"><label for="hotel-destination">Destination</label><select class="select" id="hotel-destination" name="destinationId"><option value="">All destinations</option></select></div>
              <div class="field"><label for="hotel-type">Style</label><select class="select" id="hotel-type" name="type">${TYPES.map(([id, label]) => `<option value="${escapeHtml(id)}">${escapeHtml(label)}</option>`).join('')}</select></div>
              <div class="field"><label for="hotel-budget">Max per night</label><select class="select" id="hotel-budget" name="maxPrice"><option value="">No limit</option><option value="2500">Under ₹2,500</option><option value="5000">Under ₹5,000</option><option value="8000">Under ₹8,000</option><option value="15000">Under ₹15,000</option></select></div>
              <div class="field"><label>&nbsp;</label><button class="btn btn-primary" type="submit">${icon('search')}Search</button></div>
              <div class="row mt-2" style="gap:12px;flex-wrap:wrap;grid-column:1/-1">
                <div class="field" style="min-width:180px"><label for="hotel-amenity">Must include</label><select class="select" id="hotel-amenity" name="amenities">${AMENITIES.map(([id, label]) => `<option value="${escapeHtml(id)}">${escapeHtml(label)}</option>`).join('')}</select></div>
                <div class="field" style="min-width:180px"><label for="hotel-sort">Sort</label><select class="select" id="hotel-sort" name="sort"><option value="">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="destination">Destination A–Z</option></select></div>
                <p class="tiny muted" style="align-self:end;margin-left:auto">${icon('info')} Rates are indicative demonstration values, not quotes.</p>
              </div>
            </form>
          </div>
          <div class="between mb-2"><p class="results-count" id="hotel-count">Loading stays…</p>${statusBadge('DEMO', 'Demonstration stay styles')}</div>
          <div id="hotel-results">${skeletonCards(6)}</div>
          <div id="hotel-pagination"></div>
          <div class="data-note mt-4">${icon('external-link')} “Check partner” opens a real search on Booking.com, Goibibo or Airbnb in a new tab. TripWeaver records that you left, but never takes payment or holds a room.</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const form = root.querySelector('#hotel-filters');
    const results = root.querySelector('#hotel-results');
    const count = root.querySelector('#hotel-count');
    const pagination = root.querySelector('#hotel-pagination');
    let page = Number(ctx.query.page) || 1;
    let totalPages = 1;
    let destinations = [];
    let saved = store.state.saved.hotels || [];

    const applyQuery = () => {
      if (ctx.query.q) form.querySelector('#hotel-q').value = ctx.query.q;
      if (ctx.query.destinationId) form.querySelector('#hotel-destination').value = ctx.query.destinationId;
      if (ctx.query.type) form.querySelector('#hotel-type').value = ctx.query.type;
      if (ctx.query.maxPrice) form.querySelector('#hotel-budget').value = ctx.query.maxPrice;
      if (ctx.query.amenities) form.querySelector('#hotel-amenity').value = ctx.query.amenities;
      if (ctx.query.sort) form.querySelector('#hotel-sort').value = ctx.query.sort;
    };

    const load = async () => {
      const params = {
        q: form.querySelector('#hotel-q').value.trim(),
        destinationId: form.querySelector('#hotel-destination').value,
        type: form.querySelector('#hotel-type').value,
        maxPrice: form.querySelector('#hotel-budget').value,
        amenities: form.querySelector('#hotel-amenity').value,
        sort: form.querySelector('#hotel-sort').value,
        page,
        limit: 12
      };
      results.innerHTML = skeletonCards(6);
      pagination.innerHTML = '';
      try {
        const data = await api.get(`/hotels${queryString(params)}`, { auth: false });
        totalPages = data.pages || 1;
        count.innerHTML = `<strong>${data.total}</strong> demonstration ${data.total === 1 ? 'stay style' : 'stay styles'} · page ${data.page} of ${data.pages}`;
        if (!data.items.length) {
          results.innerHTML = emptyState({ iconName: 'bed-double', title: 'No stay styles match that filter', body: 'Try a broader price ceiling, a different destination, or clear the amenity filter. Real inventory lives on a booking partner.', action: { label: 'Clear filters', href: '#/hotels' } });
        } else {
          results.innerHTML = `<div class="grid-3">${data.items.map((hotel) => hotelCard(hotel, { saved: saved.some((row) => row.hotelId === hotel.id || row.hotel?.id === hotel.id) })).join('')}</div>`;
        }
        refreshIcons(results);
        if (totalPages > 1) {
          pagination.innerHTML = `
            <div class="pagination" role="navigation" aria-label="Stay pages">
              <button type="button" class="btn btn-sm btn-ghost" data-hotel-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>${icon('arrow-left')}Previous</button>
              <span class="small muted">Page ${page} of ${totalPages}</span>
              <button type="button" class="btn btn-sm btn-ghost" data-hotel-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next${icon('arrow-right')}</button>
            </div>
          `;
          refreshIcons(pagination);
        }
        replaceQuery({
          q: params.q, destinationId: params.destinationId, type: params.type,
          maxPrice: params.maxPrice, amenities: params.amenities, sort: params.sort,
          page: page > 1 ? page : ''
        });
      } catch (error) {
        results.innerHTML = errorState(error, { retryId: 'hotel-retry' });
        results.querySelector('#hotel-retry')?.addEventListener('click', load);
      }
    };

    try {
      const [destinationData, savedData] = await Promise.all([
        api.get('/destinations?limit=48', { auth: false }),
        store.isAuthed ? store.loadSaved() : Promise.resolve(store.state.saved)
      ]);
      destinations = destinationData.items || [];
      saved = savedData?.hotels || [];
      form.querySelector('#hotel-destination').innerHTML = `<option value="">All destinations</option>${destinations.map((destination) => `<option value="${escapeHtml(destination.id)}">${escapeHtml(destination.name)} · ${escapeHtml(destination.stateName)}</option>`).join('')}`;
      applyQuery();
      load();
    } catch (error) {
      results.innerHTML = errorState(error, { retryId: 'hotel-retry' });
      results.querySelector('#hotel-retry')?.addEventListener('click', () => load());
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      page = 1;
      load();
    });
    form.querySelectorAll('select').forEach((select) => select.addEventListener('change', () => { page = 1; load(); }));

    pagination.addEventListener('click', (event) => {
      const button = event.target.closest('[data-hotel-page]');
      if (!button || button.disabled) return;
      page = Number(button.dataset.hotelPage);
      load();
      root.querySelector('#hotel-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    results.addEventListener('click', async (event) => {
      const heart = event.target.closest('[data-save-hotel]');
      if (heart) {
        if (!store.isAuthed) {
          toast('Sign in to save stay styles.', { type: 'info', action: { label: 'Sign in', onClick: () => navigate(`/login?next=${encodeURIComponent(parseLocation().full)}`) } });
          return;
        }
        const hotelId = heart.dataset.saveHotel;
        const existing = (store.state.saved.hotels || []).find((row) => row.hotelId === hotelId || row.hotel?.id === hotelId);
        try {
          if (existing) {
            await api.delete(`/profile/saved/hotels/${encodeURIComponent(existing.id)}`);
            store.markSaved('hotels', hotelId, false);
            heart.classList.remove('saved');
            heart.setAttribute('aria-pressed', 'false');
            toast('Saved stay removed.', { type: 'info' });
          } else {
            await api.post('/profile/saved/hotels', { hotelId });
            const latest = await store.loadSaved();
            saved = latest.hotels || [];
            heart.classList.add('saved');
            heart.setAttribute('aria-pressed', 'true');
            toast('Stay saved to your account.', { type: 'success' });
          }
        } catch (error) { toast(error.message, { type: 'error' }); }
        return;
      }
      const book = event.target.closest('[data-book-hotel]');
      if (book) {
        openHotelBooking({ hotelName: book.dataset.hotelName, destinationName: book.dataset.destination, entityId: book.dataset.bookHotel });
      }
    });
  }
};

register('/hotels', hotelsPage);
