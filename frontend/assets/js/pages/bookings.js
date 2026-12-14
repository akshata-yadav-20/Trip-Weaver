/* External booking redirects and recorded confirmations */

import { api } from '../lib/api.js';
import { register } from '../lib/router.js';
import { escapeHtml, icon, inr, refreshIcons, formatDateShort } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast, confirmDialog } from '../lib/ui.js';
import { openHotelBooking, openActivityBooking, quickPartnerRedirect } from '../lib/booking.js';

const PARTNER_LABELS = {
  irctc: 'IRCTC — Indian Railways',
  makemytripflights: 'MakeMyTrip Flights',
  easemytrip: 'EaseMyTrip',
  redbus: 'redBus',
  abhibus: 'AbhiBus',
  ola: 'Ola cabs',
  uber: 'Uber',
  booking: 'Booking.com',
  goibibo: 'Goibibo',
  airbnb: 'Airbnb',
  viator: 'Viator',
  getyourguide: 'GetYourGuide',
  googlemaps: 'Google Maps Directions'
};

export const bookingsPage = {
  title: 'Bookings & partners — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Book where the inventory is',
        title: 'TripWeaver never takes your payment.',
        lede: 'Every booking opens on the partner’s own site. You can record a confirmation here afterward so your trip timeline stays in one place — TripWeaver does not verify it.',
        actions: `<a class="btn btn-ghost" href="#/hotels">${icon('bed')}Stays</a><a class="btn btn-ghost" href="#/experiences">${icon('sparkles')}Experiences</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card card-pad">
            <div class="between"><h3>Open a partner search</h3><span class="tag">External site</span></div>
            <p class="small muted mt-1">Choose a partner, prefill what you know, and open the search in a new tab. Live prices and availability belong to the partner.</p>
            <div id="partner-grid"></div>
          </div>
          <div class="section-head mt-4"><div><span class="eyebrow">Your recorded bookings</span><h2>External confirmations</h2><p>Entries you saved after booking outside TripWeaver.</p></div></div>
          <div id="booking-host">${inlineLoader('Loading your bookings…')}</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const grid = root.querySelector('#partner-grid');
    const host = root.querySelector('#booking-host');

    try {
      const data = await api.get('/booking/partners', { auth: false });
      const partners = data.partners || [];
      grid.innerHTML = `
        <div class="grid-3">${partners.map((partner) => `
          <article class="card partner-card card-hover">
            <div class="between">
              <div>
                <h3>${escapeHtml(PARTNER_LABELS[partner.id] || partner.name)}</h3>
                <p class="small muted">${escapeHtml(partner.note || '')}</p>
              </div>
              <span class="badge category-${partner.category}">${escapeHtml(partner.category)}</span>
            </div>
            <button type="button" class="btn btn-sm btn-soft btn-block mt-2" data-partner="${escapeHtml(partner.id)}" data-category="${escapeHtml(partner.category)}">${icon('external-link')}Open ${escapeHtml(partner.name)}</button>
          </article>
        `).join('')}</div>
      `;
      refreshIcons(grid);
      grid.addEventListener('click', (event) => {
        const button = event.target.closest('[data-partner]');
        if (!button) return;
        quickPartnerRedirect(button.dataset.partner, {
          destination: button.dataset.destination || '',
          checkin: button.dataset.checkin || '',
          checkout: button.dataset.checkout || ''
        }).catch((error) => toast(error.message, { type: 'error' }));
      });
    } catch (error) {
      grid.innerHTML = errorState(error, { retryId: 'partner-retry' });
    }

    try {
      const data = await api.get('/bookings');
      const redirects = data.redirects || [];
      const confirmations = data.confirmations || [];
      host.innerHTML = `
        <div class="grid-3">
          ${confirmations.map((booking) => `
            <article class="card booking-card card-hover">
              <div class="between">
                <div>
                  <h3>${escapeHtml(booking.title)}</h3>
                  <p class="small muted">${escapeHtml(booking.partnerName || 'External booking')} · ${escapeHtml(booking.entityType || 'package')}</p>
                  ${booking.travelDate ? `<p class="tiny muted">${icon('calendar')} ${formatDateShort(booking.travelDate)}</p>` : ''}
                </div>
                <div style="text-align:right"><strong>${inr(booking.amount || 0)}</strong></div>
              </div>
              ${booking.externalRef ? `<p class="tiny muted">${icon('file-text')} Ref ${escapeHtml(booking.externalRef)}</p>` : ''}
              <div class="row mt-2">
                <button type="button" class="btn btn-sm btn-ghost text-danger" data-remove-booking="${escapeHtml(booking.id)}">${icon('trash-2')}Remove record</button>
              </div>
            </article>
          `).join('') || '<p class="small muted">No recorded bookings yet.</p>'}
        </div>
      `;
      refreshIcons(host);
      host.addEventListener('click', async (event) => {
        const remove = event.target.closest('[data-remove-booking]');
        if (!remove) return;
        const confirmed = await confirmDialog({ title: 'Remove this booking record?', message: 'This only removes the local note, not your booking with the partner.', confirmLabel: 'Remove', danger: true });
        if (!confirmed) return;
        try {
          await api.delete(`/bookings/${encodeURIComponent(remove.dataset.removeBooking)}`);
          toast('Booking record removed.', { type: 'success' });
          bookingsPage.mount(ctx, root);
        } catch (error) { toast(error.message, { type: 'error' }); }
      });
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'booking-retry' });
      host.querySelector('#booking-retry')?.addEventListener('click', () => bookingsPage.mount(ctx, root));
    }
  }
};

register('/bookings', bookingsPage, { auth: true });
