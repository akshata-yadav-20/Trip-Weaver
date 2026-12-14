/* Destination guide */

import { api } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate } from '../lib/router.js';
import {
  escapeHtml, icon, inr, formatDate, formatDateShort, refreshIcons, statusBadge,
  titleCase, stars, categoryName, imageFallback, creditLine, statusHint
} from '../lib/utils.js';
import { emptyState, errorState, modal, toast } from '../lib/ui.js';
import { createMap, addDestinationMarkers, destinationIcon, fitPoints, mapFallbackText } from '../lib/map.js';
import { openHotelBooking, openActivityBooking } from '../lib/booking.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function weatherIcon(name) {
  const map = {
    sun: 'sun', 'cloud-sun': 'cloud-sun', cloud: 'cloud', 'cloud-rain': 'cloud-rain',
    'cloud-lightning': 'cloud-lightning', snowflake: 'snowflake', 'cloud-fog': 'cloud-fog',
    wind: 'wind', droplets: 'droplets'
  };
  return map[name] || 'cloud-sun';
}

function heroBlock(destination, saved) {
  return `
    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="#/">Home</a>${icon('chevron-right')}<a href="#/explore">Explore</a>${icon('chevron-right')}<span>${escapeHtml(destination.name)}</span>
        </nav>
        <div class="page-hero-media detail-hero">
          <img src="${escapeHtml(imageFallback(destination.heroImage))}" alt="View of ${escapeHtml(destination.name)}" width="1600" height="900" fetchpriority="high">
          <span class="detail-credit">${escapeHtml(creditLine(destination.heroImageCredit))}${destination.heroImageCredit?.sourceUrl ? ` · <a href="${escapeHtml(destination.heroImageCredit.sourceUrl)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">source</a>` : ''}</span>
          <div class="hero-info">
            <span class="eyebrow">${escapeHtml(destination.region)} India · ${escapeHtml(destination.stateName)}</span>
            <h1>${escapeHtml(destination.name)}</h1>
            <p class="lede">${escapeHtml(destination.tagline || '')}</p>
            <div class="status-row">
              ${statusBadge('CURATED')}
              ${(destination.categories || []).slice(0, 3).map((id) => `<span class="tag">${escapeHtml(categoryName(store.state.meta, id))}</span>`).join('')}
            </div>
            <div class="detail-actions">
              <button type="button" class="btn btn-white" id="save-destination" aria-pressed="${saved}">${icon('heart')}${saved ? 'Saved' : 'Save guide'}</button>
              <button type="button" class="btn btn-orange" id="plan-here">${icon('sparkles')}Plan a trip here</button>
              <button type="button" class="btn btn-ghost" style="color:#fff;border-color:rgba(255,255,255,.4)" id="share-destination">${icon('share-2')}Share</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function sideMarkup(destination, budget) {
  return `
    <aside class="detail-side">
      <div class="card side-card">
        <span class="eyebrow no-rule">Daily budget</span>
        <div class="price-line"><span>Backpacker</span><strong>${inr(budget.budget)}</strong></div>
        <div class="price-line"><span>Mid-range</span><strong>${inr(budget.mid)}</strong></div>
        <div class="price-line"><span>Comfort</span><strong>${inr(budget.comfort)}</strong></div>
        <p class="tiny muted mt-2">Per person, per day. Editorial estimates for food, local transport and a mid-range stay — not live prices.</p>
        <a class="btn btn-primary btn-block mt-2" href="#/planner?destination=${encodeURIComponent(destination.id)}">${icon('sparkles')}Draft an itinerary</a>
      </div>
      <div class="card side-card" id="dest-weather-card">
        <div class="between"><span class="eyebrow no-rule">Weather now</span>${statusBadge('LIVE_VERIFIED')}</div>
        <div id="dest-weather"><div class="loading-inline" style="padding:12px 0"><span class="spinner"></span>Fetching Open-Meteo…</div></div>
      </div>
      <div class="card side-card">
        <span class="eyebrow no-rule">Practical</span>
        <div class="price-line"><span>Ideal stay</span><strong>${Array.isArray(destination.recommendedDays) ? destination.recommendedDays.join('–') : '2–3'} days</strong></div>
        <div class="price-line"><span>Best time</span><strong>${escapeHtml(destination.bestTime || 'Check locally')}</strong></div>
        <div class="price-line"><span>Nearest city</span><strong>${escapeHtml(destination.city?.name || destination.stateName || '—')}</strong></div>
        <div class="data-note mt-2">${icon('info')} Timings, entry fees and permits change. Confirm with the official source before you travel.</div>
      </div>
      <div class="card side-card">
        <span class="eyebrow no-rule">How this guide is labelled</span>
        <div class="stack-sm mt-1">
          ${statusBadge('CURATED')} <span class="small muted">Editorial overview, tips and food areas.</span>
          ${statusBadge('LIVE_VERIFIED')} <span class="small muted">Weather, nearby OSM places, road routing.</span>
          ${statusBadge('DEMO')} <span class="small muted">Stay styles and indicative rates.</span>
        </div>
      </div>
    </aside>
  `;
}

export const destinationPage = {
  async render(ctx) {
    return `<div class="container section"><div class="loading-page"><span class="spinner"></span><p>Opening the ${escapeHtml(ctx.params.id)} guide…</p></div></div>`;
  },

  async mount(ctx, root) {
    let destination;
    try {
      destination = await api.get(`/destinations/${encodeURIComponent(ctx.params.id)}`, { auth: false });
    } catch (error) {
      root.innerHTML = `<div class="container section">${errorState(error, { retryId: 'dest-retry' })}</div>`;
      root.querySelector('#dest-retry')?.addEventListener('click', () => window.dispatchEvent(new HashChangeEvent('hashchange')));
      return;
    }
    const saved = Boolean(destination.saved) || store.isSaved('destinations', destination.id);
    const budget = destination.dailyBudget || { budget: 2000, mid: 4500, comfort: 10000 };
    const months = (destination.bestMonths || []).map((m) => MONTHS[Number(m) - 1]).filter(Boolean);
    const popular = destination.attractions?.popular || [];
    const hidden = destination.attractions?.hidden || [];
    const allImages = [destination.heroImageCredit, ...(destination.images || [])].filter(Boolean);

    root.innerHTML = `
      ${heroBlock(destination, saved)}
      <div class="container">
        <div class="detail-layout" style="margin-top:34px">
          <div class="detail-body">
            <nav class="detail-nav" aria-label="Guide sections">
              ${[['overview', 'Overview'], ['experiences', 'Experiences'], ['attractions', 'Things to do'], ['food', 'Food'], ['stays', 'Stays'], ['reviews', 'Reviews'], ['map', 'Map']].map(([id, label]) => `<button type="button" data-scroll="${id}">${label}</button>`).join('')}
            </nav>

            <section class="section-block" id="overview">
              <span class="eyebrow">The guide</span>
              <h2 class="mt-1">Why ${escapeHtml(destination.name)}?</h2>
              <div class="prose mt-2"><p>${escapeHtml(destination.overview || '')}</p></div>
              <div class="fact-grid">
                <div class="fact-box"><div class="label">Best months</div><div class="value">${months.length ? escapeHtml(months.join(' · ')) : escapeHtml(destination.bestTime || 'Year-round')}</div></div>
                <div class="fact-box"><div class="label">Suggested stay</div><div class="value">${Array.isArray(destination.recommendedDays) ? destination.recommendedDays.join('–') : '2–3'} days</div></div>
                <div class="fact-box"><div class="label">Region</div><div class="value">${escapeHtml(destination.region)} India</div></div>
                <div class="fact-box"><div class="label">State</div><div class="value">${escapeHtml(destination.stateName)}</div></div>
              </div>
              ${allImages.length ? `
                <div class="gallery mt-4" id="dest-gallery">
                  ${allImages.slice(0, 5).map((image, index) => `
                    <button type="button" data-gallery-index="${index}" aria-label="Open photo ${index + 1} of ${escapeHtml(destination.name)}">
                      <img src="${escapeHtml(imageFallback(image.thumbUrl || image.url))}" alt="${escapeHtml(image.caption || destination.name)}" loading="lazy">
                      <span class="gallery-credit">${escapeHtml(creditLine(image))}</span>
                    </button>
                  `).join('')}
                </div>
              ` : ''}
              <div class="split mt-4" style="grid-template-columns:1fr 1fr;gap:22px;align-items:start">
                <div class="card card-pad">
                  <h3>${icon('lightbulb')} Good to know</h3>
                  <div class="prose mt-2"><ul>${(destination.tips || []).map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}</ul></div>
                </div>
                <div class="card card-pad">
                  <h3>${icon('shield-check')} Safety notes</h3>
                  <div class="prose mt-2"><ul>${(destination.safety || ['Check local conditions and official advisories before activities.']).map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}</ul></div>
                  <a class="btn-link mt-2" href="#/safety?destination=${encodeURIComponent(destination.id)}">Safety & helplines ${icon('arrow-right')}</a>
                </div>
              </div>
              <div class="fact-grid mt-3">
                <div class="fact-box"><div class="label">Local transport</div><div class="value" style="font-weight:500;font-size:.82rem">${escapeHtml(destination.localTransport || 'Check locally.')}</div></div>
                <div class="fact-box"><div class="label">Sunrise spots</div><div class="value" style="font-weight:500;font-size:.82rem">${(destination.sunriseSpots || []).map(escapeHtml).join(' · ') || 'Ask locally.'}</div></div>
              </div>
            </section>

            <section class="section-block" id="experiences">
              <div class="between"><div><span class="eyebrow">Do something</span><h2 class="mt-1">Experiences worth building a day around</h2></div><span class="tag outline">Curated · verify operators</span></div>
              <div class="grid-auto mt-3">
                ${(destination.experiences || []).map((experience) => `
                  <article class="card experience-card">
                    <div class="experience-media">
                      <img src="${escapeHtml(imageFallback(experience.image || destination.heroImage))}" alt="${escapeHtml(experience.name)}" loading="lazy">
                      ${statusBadge('CURATED', 'Curated')}
                    </div>
                    <div class="experience-body">
                      <span class="tag teal">${escapeHtml(titleCase(experience.category || 'experience'))}</span>
                      <h3>${escapeHtml(experience.name)}</h3>
                      <p class="desc">${escapeHtml(experience.description || '')}</p>
                      <div class="row small muted">
                        ${experience.duration ? `<span>${icon('clock')} ${escapeHtml(experience.duration)}</span>` : ''}
                        ${experience.priceFrom ? `<span>${icon('indian-rupee')} from ${inr(experience.priceFrom)} <span class="tiny">est.</span></span>` : ''}
                      </div>
                      <div class="experience-foot">
                        <button type="button" class="btn btn-sm btn-soft" data-book-activity="${escapeHtml(experience.name)}">Find operators ${icon('external-link')}</button>
                      </div>
                    </div>
                  </article>
                `).join('') || `<p class="muted small">Experiences are being curated for this destination.</p>`}
              </div>
            </section>

            <section class="section-block" id="attractions">
              <span class="eyebrow">See & do</span>
              <h2 class="mt-1">The obvious, and the overlooked</h2>
              <p class="small muted mt-1">Popular places first, then quieter options. Entry fees and timings change — always confirm locally.</p>
              <h3 class="mt-3" style="font-size:1rem">Popular</h3>
              <div class="attraction-grid mt-2">
                ${popular.map((attraction) => `
                  <article class="attraction-card">
                    <img src="${escapeHtml(imageFallback(attraction.image || destination.heroImage))}" alt="${escapeHtml(attraction.name)}" loading="lazy">
                    <div class="body">
                      <div class="between" style="align-items:flex-start"><h4>${escapeHtml(attraction.name)}</h4>${statusBadge('CURATED')}</div>
                      <p>${escapeHtml(attraction.description || '')}</p>
                      <div class="row tiny muted" style="gap:10px;margin-top:4px">
                        ${attraction.entryFee ? `<span>${icon('ticket')} ${escapeHtml(attraction.entryFee)}</span>` : ''}
                        ${attraction.category ? `<span>${escapeHtml(titleCase(attraction.category))}</span>` : ''}
                      </div>
                    </div>
                  </article>
                `).join('') || '<p class="muted small">No attractions loaded.</p>'}
              </div>
              ${hidden.length ? `
                <h3 class="mt-4" style="font-size:1rem">Hidden corners</h3>
                <div class="attraction-grid mt-2">
                  ${hidden.map((attraction) => `
                    <article class="attraction-card">
                      <img src="${escapeHtml(imageFallback(attraction.image || destination.heroImage))}" alt="${escapeHtml(attraction.name)}" loading="lazy">
                      <div class="body">
                        <div class="between" style="align-items:flex-start"><h4>${escapeHtml(attraction.name)}</h4><span class="tag orange">Hidden gem</span></div>
                        <p>${escapeHtml(attraction.description || '')}</p>
                        <div class="row tiny muted"><span>${icon('users')} Fewer visitors · verify access locally</span></div>
                      </div>
                    </article>
                  `).join('')}
                </div>
              ` : ''}
            </section>

            <section class="section-block" id="food">
              <span class="eyebrow">Eat here</span>
              <h2 class="mt-1">What ${escapeHtml(destination.name)} tastes like</h2>
              <div class="grid-auto mt-3">
                ${(destination.foods || []).map((dish) => `
                  <article class="card food-card">
                    <div class="food-top">
                      <div><span class="tag ${dish.type === 'non-veg' ? 'orange' : 'teal'}">${escapeHtml(dish.type === 'non-veg' ? 'Non-veg' : dish.type === 'vegan' ? 'Vegan' : 'Vegetarian')}</span><h3 style="margin-top:8px">${escapeHtml(dish.name)}</h3></div>
                      <span class="icon-disc orange sm">${icon('utensils')}</span>
                    </div>
                    <div class="body">
                      <p class="small muted">${escapeHtml(dish.description || '')}</p>
                      <span class="where">${icon('map-pin')} ${escapeHtml(dish.where || 'Ask locally')}</span>
                    </div>
                  </article>
                `).join('') || '<p class="muted small">Food notes are being curated.</p>'}
              </div>
              ${(destination.placesToEat || []).length ? `
                <h3 class="mt-4" style="font-size:1rem">Curated food areas</h3>
                <div class="stack mt-2">
                  ${destination.placesToEat.map((place) => `
                    <div class="list-row">
                      <span class="icon-disc sm">${icon('utensils-crossed')}</span>
                      <div class="grow"><h4>${escapeHtml(place.name)}</h4><p>${escapeHtml(place.description || '')}</p><p class="tiny">${escapeHtml(place.sourceNote || 'Area suggestion; verify the venue and hours locally.')}</p></div>
                      <span class="tag outline">${escapeHtml(place.priceBand || '—')}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
              <div class="data-note mt-3">${icon('info')} Restaurant suggestions describe areas, not live menus, opening hours or availability.</div>
            </section>

            <section class="section-block" id="stays">
              <div class="between"><div><span class="eyebrow">Sleep well</span><h2 class="mt-1">Stays, clearly labelled</h2></div><span class="tag outline">Demo stay styles</span></div>
              <div class="data-note warn mt-2">${icon('alert-triangle')} These are demonstration stay styles with indicative rates, not live hotel listings. Ratings and inventory are not fabricated; check real properties with a partner.</div>
              <div class="grid-2 mt-3">
                ${(destination.stays || []).map((hotel) => `
                  <article class="card hotel-card">
                    <div class="hotel-media"><img src="${escapeHtml(imageFallback(hotel.images?.[0]))}" alt="${escapeHtml(hotel.name)}" loading="lazy"><span class="status status-demo">Demo stay style</span></div>
                    <div class="hotel-body">
                      <div class="between"><span class="tag teal">${escapeHtml(hotel.type)}</span><span class="tiny muted">${escapeHtml(hotel.addressArea || '')}</span></div>
                      <h3>${escapeHtml(hotel.name)}</h3>
                      <p class="small muted">${escapeHtml(hotel.description)}</p>
                      <div class="hotel-price"><span><strong class="amount">${inr(hotel.priceFrom)}</strong> <span class="unit">/ night, indicative</span></span><button type="button" class="btn btn-sm btn-primary" data-book-hotel="${escapeHtml(hotel.name)}">Check partner</button></div>
                    </div>
                  </article>
                `).join('') || '<p class="muted small">No stay styles yet.</p>'}
              </div>
            </section>

            <section class="section-block" id="reviews">
              <span class="eyebrow">Traveller notes</span>
              <h2 class="mt-1">Reviews from the community</h2>
              <div id="reviews-host"><div class="loading-inline" style="padding:16px 0"><span class="spinner"></span>Loading reviews…</div></div>
            </section>

            <section class="section-block" id="map">
              <span class="eyebrow">Orientation</span>
              <h2 class="mt-1">Where everything sits</h2>
              <div class="map-panel mt-2"><div class="map map-tall" id="dest-map" aria-label="Map of ${escapeHtml(destination.name)}"></div><div class="map-chip-row"><span class="map-chip">${icon('map-pin')} ${escapeHtml(destination.name)} & nearby attractions</span></div></div>
              <p class="tiny muted mt-2">Map data © OpenStreetMap contributors. Attraction pins are curated coordinates and may not reflect the exact entrance.</p>
              ${destination.nearbyDestinations?.length ? `
                <h3 class="mt-4" style="font-size:1rem">Nearby guides</h3>
                <div class="chip-group mt-2">
                  ${destination.nearbyDestinations.map((nearby) => `<a class="chip" href="#/destination/${encodeURIComponent(nearby.id)}">${escapeHtml(nearby.name)} <span class="muted tiny">${nearby.distanceKm} km</span></a>`).join('')}
                </div>
              ` : ''}
            </section>
          </div>
          ${sideMarkup(destination, budget)}
        </div>
      </div>
    `;
    refreshIcons(root);

    /* Section scroll */
    root.querySelectorAll('[data-scroll]').forEach((button) => button.addEventListener('click', () => {
      const section = root.querySelector(`#${button.dataset.scroll}`);
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));

    /* Save destination */
    const saveButton = root.querySelector('#save-destination');
    saveButton?.addEventListener('click', async () => {
      if (!store.isAuthed) {
        toast('Sign in to save this guide.', { type: 'info', action: { label: 'Sign in', onClick: () => navigate(`/login?next=/destination/${destination.id}`) } });
        return;
      }
      const isSavedNow = saveButton.getAttribute('aria-pressed') === 'true';
      try {
        if (isSavedNow) await api.delete(`/profile/saved/destinations/${destination.id}`);
        else await api.post('/profile/saved/destinations', { destinationId: destination.id });
        store.markSaved('destinations', destination.id, !isSavedNow);
        saveButton.setAttribute('aria-pressed', String(!isSavedNow));
        saveButton.innerHTML = `${icon('heart')}${!isSavedNow ? 'Saved' : 'Save guide'}`;
        refreshIcons(saveButton);
        toast(isSavedNow ? 'Removed from saved guides.' : 'Guide saved to your account.', { type: 'success' });
      } catch (error) {
        toast(error.message, { type: 'error' });
      }
    });

    root.querySelector('#plan-here')?.addEventListener('click', () => navigate(`/planner?destination=${encodeURIComponent(destination.id)}`));
    root.querySelector('#share-destination')?.addEventListener('click', async () => {
      const url = `${window.location.origin}${window.location.pathname}#/destination/${destination.id}`;
      try {
        if (navigator.share) await navigator.share({ title: `${destination.name} — TripWeaver`, text: destination.tagline, url });
        else { await navigator.clipboard.writeText(url); toast('Link copied to clipboard.', { type: 'success' }); }
      } catch { /* cancelled */ }
    });

    /* Gallery lightbox */
    if (allImages.length) {
      root.querySelectorAll('[data-gallery-index]').forEach((button) => button.addEventListener('click', () => {
        const index = Number(button.dataset.galleryIndex);
        let current = index;
        const open = (position) => {
          const image = allImages[position];
          const lightbox = document.createElement('div');
          lightbox.className = 'lightbox';
          lightbox.setAttribute('role', 'dialog');
          lightbox.setAttribute('aria-modal', 'true');
          lightbox.innerHTML = `
            <button type="button" class="icon-btn lightbox-close" aria-label="Close photo">${icon('x')}</button>
            <img src="${escapeHtml(imageFallback(image.url || image.thumbUrl))}" alt="${escapeHtml(image.caption || destination.name)}">
            <div class="lightbox-meta">${escapeHtml(creditLine(image))} · ${image.license || ''} · <a href="${escapeHtml(image.sourceUrl || '#')}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">Wikimedia Commons</a></div>
          `;
          document.body.appendChild(lightbox);
          refreshIcons(lightbox);
          const close = () => { lightbox.remove(); document.body.classList.remove('no-scroll'); };
          lightbox.querySelector('.lightbox-close').addEventListener('click', close);
          lightbox.addEventListener('click', (event) => { if (event.target === lightbox) close(); });
          document.addEventListener('keydown', function onKey(event) {
            if (event.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); }
          });
          document.body.classList.add('no-scroll');
        };
        open(current);
      }));
    }

    /* Hotel + activity hand-offs */
    root.querySelectorAll('[data-book-hotel]').forEach((button) => button.addEventListener('click', () => {
      openHotelBooking({ destinationName: destination.name, hotelName: button.dataset.bookHotel });
    }));
    root.querySelectorAll('[data-book-activity]').forEach((button) => button.addEventListener('click', () => {
      openActivityBooking({ destinationName: destination.name, activityName: button.dataset.bookActivity });
    }));

    /* Weather */
    loadWeather(root, destination);

    /* Reviews */
    loadReviews(root, destination);

    /* Map */
    if (window.L) {
      const mapEl = root.querySelector('#dest-map');
      const map = createMap(mapEl, { center: [destination.lat, destination.lng], zoom: 11, scrollWheelZoom: false });
      if (map) {
        const points = [[destination.lat, destination.lng]];
        const marker = window.L.marker([destination.lat, destination.lng]).addTo(map).bindPopup(`<b>${escapeHtml(destination.name)}</b><div style="color:#6a7a80;font-size:.72rem">${escapeHtml(destination.stateName)}</div>`);
        marker.openPopup();
        [...popular, ...hidden].forEach((attraction) => {
          if (!Number.isFinite(Number(attraction.lat)) || !Number.isFinite(Number(attraction.lng))) return;
          window.L.marker([attraction.lat, attraction.lng], { icon: destinationIcon(attraction.hidden ? 'hidden' : 'destination') })
            .addTo(map)
            .bindPopup(`<b>${escapeHtml(attraction.name)}</b><div style="max-width:200px;font-size:.72rem">${escapeHtml(attraction.description || '')}</div><div style="margin-top:3px;color:#b98a37;font-size:.65rem;font-weight:700">CURATED</div>`);
          points.push([attraction.lat, attraction.lng]);
        });
        if (points.length > 1) fitPoints(map, points, { maxZoom: 13, padding: [40, 40] });
      } else {
        mapFallbackText(root.querySelector('#dest-map'));
      }
    } else {
      mapFallbackText(root.querySelector('#dest-map'));
    }
  }
};

async function loadWeather(root, destination) {
  const host = root.querySelector('#dest-weather');
  if (!host) return;
  try {
    const forecast = await api.get(`/destinations/${encodeURIComponent(destination.id)}/weather?days=4`, { auth: false });
    const current = forecast.current || {};
    host.innerHTML = `
      <div class="row" style="align-items:center;gap:14px;margin-top:8px">
        <span class="icon-disc gold" style="width:52px;height:52px">${icon(weatherIcon(current.icon))}</span>
        <div>
          <div style="font-family:var(--font-display);font-size:2.4rem;line-height:1">${Math.round(current.temperature)}°<sup style="font-size:1rem">C</sup></div>
          <div class="small muted">${escapeHtml(current.summary || '')} · feels ${Math.round(current.feelsLike ?? current.temperature)}°</div>
        </div>
      </div>
      <div class="list-row" style="padding:10px 0"><span class="small muted">Humidity</span><span class="grow"></span><strong class="small">${current.humidity ?? '—'}%</strong></div>
      <div class="list-row" style="padding:10px 0"><span class="small muted">Wind</span><span class="grow"></span><strong class="small">${current.windSpeed ?? '—'} km/h</strong></div>
      <div class="forecast-row mt-2" style="grid-template-columns:repeat(4,1fr);gap:5px">
        ${(forecast.daily || []).slice(0, 4).map((day) => `
          <div class="forecast-day" style="padding:8px 4px">
            <div class="day">${escapeHtml(formatDateShort(day.date))}</div>
            <div class="icon" style="margin:4px auto">${icon(weatherIcon(day.icon))}</div>
            <div class="temp" style="font-size:.72rem">${Math.round(day.maxTemp)}° / ${Math.round(day.minTemp)}°</div>
            <div class="rain">${day.precipitationProbability}%</div>
          </div>
        `).join('')}
      </div>
      <div class="between mt-2"><span class="tiny muted">${forecast.stale ? `Cached forecast · fetched ~${forecast.staleAgeMinutes || 0} min ago` : 'Live · Open-Meteo'}</span><a class="btn-link tiny" href="#/weather?destination=${encodeURIComponent(destination.id)}">Details ${icon('arrow-right')}</a></div>
    `;
    refreshIcons(host);
  } catch {
    host.innerHTML = `<p class="small muted">Live weather is unavailable right now. It will refresh on your next visit.</p>`;
  }
}

async function loadReviews(root, destination) {
  const host = root.querySelector('#reviews-host');
  if (!host) return;
  try {
    const data = await api.get(`/destinations/${encodeURIComponent(destination.id)}/reviews`, { auth: false });
    const summary = data.summary || { count: 0, average: null, distribution: [] };
    host.innerHTML = `
      <div class="split mt-3" style="grid-template-columns:280px 1fr;gap:26px;align-items:start">
        <div class="card card-pad">
          <div style="font-family:var(--font-display);font-size:3.4rem;line-height:1">${summary.average ? summary.average.toFixed(1) : '—'}</div>
          ${stars(summary.average)}
          <p class="small muted mt-1">${summary.count} ${summary.count === 1 ? 'review' : 'reviews'} from TripWeaver travellers</p>
          <div class="stack-sm mt-2">
            ${[5, 4, 3, 2, 1].map((rating) => {
              const row = summary.distribution?.find((item) => item.rating === rating) || { count: 0 };
              const percent = summary.count ? Math.round((row.count / summary.count) * 100) : 0;
              return `<div class="between tiny"><span>${rating} ★</span><span class="muted">${row.count}</span></div><div style="height:5px;background:var(--surface-3);border-radius:999px;overflow:hidden"><div style="width:${percent}%;height:100%;background:var(--gold);border-radius:999px"></div></div>`;
            }).join('')}
          </div>
          <button type="button" class="btn btn-primary btn-block mt-3" id="review-open">${icon('pen-line')}Write a review</button>
          <p class="tiny muted mt-2">Reviews are opinions from signed-in travellers. No purchase verification is implied.</p>
        </div>
        <div>
          <div class="stack" id="review-list">
            ${(data.items || []).length ? data.items.map((review) => `
              <article class="card review-card">
                <div class="review-head">
                  <span class="avatar">${escapeHtml((review.authorName || 'T')[0])}</span>
                  <div class="grow"><h4>${escapeHtml(review.authorName || 'Traveller')}${review.isMine ? ' · you' : ''}</h4><p>${escapeHtml(review.tripType || 'trip')} · ${escapeHtml(formatDate(review.createdAt))}</p></div>
                  ${stars(review.rating)}
                </div>
                <h4>${escapeHtml(review.title)}</h4>
                <p class="review-body">${escapeHtml(review.body)}</p>
                <div class="review-actions">
                  <button type="button" class="btn-link small" data-helpful="${escapeHtml(review.id)}">${icon('thumbs-up')}Helpful${review.helpfulCount ? ` (${review.helpfulCount})` : ''}</button>
                </div>
              </article>
            `).join('') : emptyState({ iconName: 'message-square-heart', title: 'No traveller notes yet', body: 'Be the first to add a practical note for this destination.', action: null })}
          </div>
        </div>
      </div>
    `;
    refreshIcons(host);
    host.querySelector('#review-open')?.addEventListener('click', () => openReviewForm(root, destination));
    host.querySelectorAll('[data-helpful]').forEach((button) => button.addEventListener('click', async () => {
      if (!store.isAuthed) { toast('Sign in to mark a review helpful.', { type: 'info' }); return; }
      try {
        await api.post(`/reviews/${button.dataset.helpful}/helpful`, {});
        toast('Thanks — your vote was recorded.', { type: 'success' });
        button.disabled = true;
      } catch (error) { toast(error.message, { type: 'error' }); }
    }));
  } catch (error) {
    host.innerHTML = `<p class="small text-danger">${escapeHtml(error.message)}</p>`;
  }
}

function openReviewForm(root, destination) {
  if (!store.isAuthed) {
    toast('Sign in to write a review.', { type: 'info', action: { label: 'Sign in', onClick: () => navigate(`/login?next=/destination/${destination.id}`) } });
    return;
  }
  let rating = 0;
  const instance = modal({
    title: `Review ${destination.name}`,
    size: 'md',
    body: `
      <form id="review-form" class="stack">
        <div class="field">
          <span class="label">Your rating</span>
          <div class="rating-input" id="rating-input" role="group" aria-label="Rating out of five">
            ${[1, 2, 3, 4, 5].map((value) => `<button type="button" data-rating="${value}" aria-label="${value} stars">★</button>`).join('')}
          </div>
          <input type="hidden" name="rating" value="0">
        </div>
        <div class="form-grid">
          <div class="field full"><label for="review-title">Headline</label><input class="input" id="review-title" name="title" maxlength="120" required placeholder="What should other travellers know?"></div>
          <div class="field full"><label for="review-body">Your note</label><textarea class="textarea" id="review-body" name="body" maxlength="2000" required placeholder="Practical detail helps: timing, crowds, access, what you would do differently."></textarea></div>
          <div class="field"><label for="review-visit">Visit month (optional)</label><input class="input" id="review-visit" name="visitDate" type="date" max="${new Date().toISOString().slice(0, 10)}"></div>
          <div class="field"><label for="review-trip">Trip type</label><select class="select" id="review-trip" name="tripType"><option value="solo">Solo</option><option value="couple">Couple</option><option value="friends">Friends</option><option value="family">Family</option><option value="business">Business</option></select></div>
        </div>
        <div class="form-error" id="review-error" role="alert"></div>
        <button class="btn btn-primary" type="submit">${icon('send')}Publish review</button>
        <p class="tiny muted">Reviews are public and attributed to your profile name. Do not include personal contact details.</p>
      </form>
    `,
    onMount: (dialog) => {
      const starsHost = dialog.querySelector('#rating-input');
      const hidden = dialog.querySelector('[name="rating"]');
      starsHost.addEventListener('click', (event) => {
        const button = event.target.closest('[data-rating]');
        if (!button) return;
        rating = Number(button.dataset.rating);
        hidden.value = String(rating);
        starsHost.querySelectorAll('button').forEach((item) => item.classList.toggle('on', Number(item.dataset.rating) <= rating));
      });
      dialog.querySelector('#review-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        const errorHost = dialog.querySelector('#review-error');
        if (!rating) { errorHost.textContent = 'Choose a rating from one to five stars.'; return; }
        const payload = Object.fromEntries(new FormData(form).entries());
        payload.rating = rating;
        payload.destinationId = destination.id;
        if (!payload.visitDate) delete payload.visitDate;
        const submit = form.querySelector('button[type="submit"]');
        submit.dataset.loading = 'true';
        submit.disabled = true;
        try {
          await api.post('/reviews', payload);
          instance.close();
          toast('Review published. Thank you for adding useful detail.', { type: 'success' });
          loadReviews(root, destination);
        } catch (error) {
          errorHost.textContent = error.message;
          submit.dataset.loading = '';
          submit.disabled = false;
        }
      });
    }
  });
}

register('/destination/:id', destinationPage);
