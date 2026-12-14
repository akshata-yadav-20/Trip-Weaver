/* External booking hand-off. TripWeaver never takes payment or holds inventory. */

import { api } from './api.js';
import { escapeHtml, icon, todayIso, addDaysIso, refreshIcons } from './utils.js';
import { modal, toast } from './ui.js';

const HOTEL_PARTNERS = [
  ['booking', 'Booking.com'],
  ['goibibo', 'Goibibo'],
  ['airbnb', 'Airbnb']
];

const ACTIVITY_PARTNERS = [
  ['viator', 'Viator'],
  ['getyourguide', 'GetYourGuide']
];

export function openHotelBooking({ destinationName = '', hotelName = '', entityId = null, checkin = '', checkout = '' } = {}) {
  return openPartnerModal({
    title: hotelName ? `Check availability for ${hotelName}` : `Find a stay in ${destinationName || 'India'}`,
    intro: 'This opens the partner site in a new tab. Prices and availability belong to the partner, not TripWeaver.',
    destinationName,
    partners: HOTEL_PARTNERS,
    showStayFields: true,
    entityType: 'hotel',
    entityId,
    checkin: checkin || addDaysIso(todayIso(), 14),
    checkout: checkout || addDaysIso(todayIso(), 16)
  });
}

export function openActivityBooking({ destinationName = '', activityName = '', entityId = null } = {}) {
  return openPartnerModal({
    title: activityName ? `Find ${activityName}` : `Find experiences in ${destinationName || 'India'}`,
    intro: 'Experience inventory and cancellation terms are controlled by the partner. Confirm what is included before paying.',
    destinationName,
    partners: ACTIVITY_PARTNERS,
    showStayFields: false,
    entityType: 'activity',
    entityId
  });
}

function openPartnerModal({ title, intro, destinationName, partners, showStayFields, entityType, entityId, checkin, checkout }) {
  const instance = modal({
    title,
    size: 'md',
    body: `
      <p class="small muted">${escapeHtml(intro)}</p>
      <form id="partner-form" class="form-section mt-2">
        <div class="form-grid">
          <div class="field full">
            <label for="partner-destination">Destination or area</label>
            <input class="input" id="partner-destination" name="destination" value="${escapeHtml(destinationName)}" required maxlength="80">
          </div>
          ${showStayFields ? `
            <div class="field"><label for="partner-checkin">Check-in</label><input class="input" id="partner-checkin" name="checkin" type="date" value="${escapeHtml(checkin)}" min="${todayIso()}" required></div>
            <div class="field"><label for="partner-checkout">Check-out</label><input class="input" id="partner-checkout" name="checkout" type="date" value="${escapeHtml(checkout)}" min="${addDaysIso(todayIso(), 1)}" required></div>
            <div class="field"><label for="partner-adults">Adults</label><input class="input" id="partner-adults" name="adults" type="number" min="1" max="12" value="2"></div>
            <div class="field"><label for="partner-rooms">Rooms</label><input class="input" id="partner-rooms" name="rooms" type="number" min="1" max="6" value="1"></div>
          ` : ''}
          <div class="field ${showStayFields ? 'full' : ''}">
            <label for="partner-select">Partner</label>
            <select class="select" id="partner-select" name="partnerId">
              ${partners.map(([id, name]) => `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-error" id="partner-error" role="alert"></div>
        <div class="between">
          <span class="tiny muted">${icon('shield-check')} Opens an external site. No payment details are collected here.</span>
          <button class="btn btn-primary" type="submit">${icon('external-link')}Get partner link</button>
        </div>
      </form>
      <div id="partner-result" hidden></div>
    `,
    onMount: (dialog) => {
      const form = dialog.querySelector('#partner-form');
      const result = dialog.querySelector('#partner-result');
      const error = dialog.querySelector('#partner-error');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        error.textContent = '';
        const submit = form.querySelector('button[type="submit"]');
        submit.dataset.loading = 'true';
        submit.disabled = true;
        const data = Object.fromEntries(new FormData(form).entries());
        try {
          const response = await api.post('/booking/redirect', {
            partnerId: data.partnerId,
            destination: data.destination,
            checkin: data.checkin,
            checkout: data.checkout,
            adults: data.adults ? Number(data.adults) : undefined,
            rooms: data.rooms ? Number(data.rooms) : undefined,
            entityType,
            entityId
          });
          form.hidden = true;
          result.hidden = false;
          result.innerHTML = `
            <div class="note-panel mt-2">
              <h4>${escapeHtml(response.partner.name)} is ready</h4>
              <p>${escapeHtml(response.disclaimer || 'You are leaving TripWeaver. The partner controls prices, availability and the booking contract.')}</p>
              <a class="btn btn-primary mt-2" href="${escapeHtml(response.url)}" target="_blank" rel="noopener noreferrer">${icon('external-link')}Continue to ${escapeHtml(response.partner.name)}</a>
              <p class="tiny muted mt-2">A redirect event has been recorded for your trip history. It does not reserve anything.</p>
            </div>
          `;
          refreshIcons(result);
        } catch (requestError) {
          error.textContent = requestError.message;
          submit.dataset.loading = '';
          submit.disabled = false;
        }
      });
    }
  });
  return instance;
}

export async function quickPartnerRedirect(partnerId, params = {}) {
  try {
    const response = await api.post('/booking/redirect', { partnerId, ...params });
    const link = document.createElement('a');
    link.href = response.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast('Opening the partner site in a new tab. TripWeaver does not complete bookings.', { type: 'info' });
    return response;
  } catch (error) {
    toast(error.message, { type: 'error' });
    return null;
  }
}
