/* Air quality and emergency safety pages are combined: safety page with alerts, air quality and emergency numbers */

import { api } from '../lib/api.js';
import { register } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons, statusBadge } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState } from '../lib/ui.js';

export const safetyPage = {
  title: 'Safety & alerts — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Safety first',
        title: 'Travel smarter, not scared.',
        lede: 'Curated guidance for women travellers, high altitudes, monsoon treks, wildlife and common scams — plus emergency numbers and destination weather advisories. None of this is official medical or legal advice.',
        actions: `<a class="btn btn-ghost" href="#/explore">${icon('compass')}Explore destinations</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card card-pad">
            <form class="search-panel" id="safety-form" style="grid-template-columns:1fr auto">
              <div class="field"><label for="safety-q">Destination</label><input class="input" id="safety-q" type="search" placeholder="Leh, Jaipur, Goa…"></div>
              <div class="field"><label>&nbsp;</label><button class="btn btn-primary" type="submit">${icon('alert-triangle')}Check advisories</button></div>
            </form>
          </div>
          <div id="safety-host">${inlineLoader('Loading safety guidance…')}</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#safety-host');
    const form = root.querySelector('#safety-form');

    const renderGuidance = (destination) => {
      const items = [
        { id: 'women', iconName: 'users', title: 'For women travellers', body: 'Share live location with a trusted contact, verify homestay hosts on two platforms, and prefer licensed taxis at night. Keep the 181 and 1091 helplines saved.' },
        { id: 'documents', iconName: 'id', title: 'Documents & permissions', body: 'Carry photo ID for flights, hotels and many monuments. Inner Line Permits are required for parts of Arunachal Pradesh; Protected Area Permits for parts of Ladakh and Sikkim.' },
        { id: 'scams', iconName: 'alert-triangle', title: 'Common travel scams', body: 'For rickshaws, agree on metre or a rate before boarding. Buy train tickets only from IRCTC or official counters. QR codes on parked vehicles are not a payment authority.' },
        { id: 'food-water', iconName: 'droplet', title: 'Food and water', body: 'Drink filtered or sealed water, especially outside metros. At small eateries, prefer freshly cooked food.' },
        { id: 'medicine', iconName: 'pill', title: 'Health kit', body: 'Pack prescriptions in original packaging, mosquito repellent, antiseptic cream and blister care.' }
      ];
      if (destination && destination.lat) items.push(
        { id: 'high-altitude', iconName: 'mountain', title: 'High-altitude travel', body: 'Above 3,000 m, ascend gradually, hydrate and allow a full rest day. Descend immediately if symptoms worsen.' },
        { id: 'monsoon', iconName: 'droplets', title: 'Monsoon and trekking', body: 'Check IMD alerts and local forest permissions before any trek. Never drive at night in the mountains during monsoon.' },
        { id: 'wildlife', iconName: 'paw-print', title: 'Wildlife safaris', body: 'Book safaris through licensed operators and official forest departments. Never alight from a jeep in a core area.' }
      );
      return items.map((item) => `
        <div class="alert-card">
          <span class="icon-disc sm">${icon(item.iconName)}</span>
          <div>
            <h4>${escapeHtml(item.title)}</h4>
            <p class="small">${escapeHtml(item.body)}</p>
          </div>
        </div>
      `).join('');
    };

    const render = async (query) => {
      host.innerHTML = inlineLoader('Loading guidance…');
      try {
        const data = await api.get(`/safety/alerts?destinationId=${query.destinationId || ''}&lat=${query.lat}&lng=${query.lng}`, { auth: false });
        const place = query.label || query.destinationId || 'India';
        host.innerHTML = `
          <div class="between" style="flex-wrap:wrap;gap:12px">
            <div style="flex:1;min-width:280px">
              <span class="eyebrow">Curated guidance</span>
              <h2>${escapeHtml(place)} travel safety</h2>
              <p class="small muted mt-1">${escapeHtml(data.note || 'General guidance only. These are not official government advisories.')}</p>
            </div>
            <a class="btn btn-sm btn-soft" href="#/safety/emergency">${icon('phone')}Emergency numbers</a>
          </div>
          <div class="grid-3 mt-3">${renderGuidance(data.destination)}</div>
          ${data.weatherAlerts?.length ? `
            <div class="card card-pad mt-4">
              <div class="between"><h3 style="font-size:1rem">Weather-derived advisories</h3>${statusBadge('LIVE_VERIFIED', 'Open-Meteo')}</div>
              <div class="grid-3 mt-2">${data.weatherAlerts.map((alert) => `
                <div class="alert-card">
                  <span class="icon-disc sm">${icon('cloud-rain')}</span>
                  <div>
                    <h4>${escapeHtml(alert.title)}</h4>
                    <p class="small">${escapeHtml(alert.body)}</p>
                    <span class="tiny muted">${escapeHtml(alert.date || '')}</span>
                  </div>
                </div>
              `).join('')}</div>
            </div>
          ` : ''}
          <div class="data-note mt-4">${icon('shield-check')} ${escapeHtml(data.note || 'Always check IMD, NDMA and local administration updates before travel.')}</div>
        `;
        refreshIcons(host);
      } catch (error) {
        host.innerHTML = errorState(error, { retryId: 'safety-retry' });
        host.querySelector('#safety-retry')?.addEventListener('click', () => render(query));
      }
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const label = form.querySelector('#safety-q').value.trim();
      try {
        const places = await api.get(`/places/search?q=${encodeURIComponent(label || 'India')}`, { auth: false });
        const place = (places.items || places || [])[0];
        render({ destinationId: place?.destinationId || '', lat: place?.lat, lng: place?.lng, label: place?.name || label || 'India' });
      } catch (error) {
        host.innerHTML = errorState(error, { retryId: 'safety-retry' });
      }
    });

    render({ destinationId: '', lat: '', lng: '', label: 'India' });
  }
};

register('/safety', safetyPage);
