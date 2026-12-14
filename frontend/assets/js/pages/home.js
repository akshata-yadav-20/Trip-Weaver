/* Home page */

import { api } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate } from '../lib/router.js';
import { escapeHtml, icon, inr, formatDate, todayIso, addDaysIso, refreshIcons, statusBadge, creditLine } from '../lib/utils.js';
import { destinationCard } from '../components/cards.js';
import { destinationCardSkeleton } from '../lib/placeholder.js';
import { attachCombo, createComboMarkup, comboValue } from '../lib/combo.js';
import { createMap, addDestinationMarkers, mapFallbackText } from '../lib/map.js';
import { emptyState, errorState, statusLegend, toast } from '../lib/ui.js';
import { festivalCard } from '../components/cards.js';

const HERO_IMAGE = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Leh_City_seen_from_Shanti_Stupa.JPG/1920px-Leh_City_seen_from_Shanti_Stupa.JPG';
const HERO_CREDIT = {
  credit: 'Wikimedia Commons contributor',
  license: 'CC BY-SA',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Leh_City_seen_from_Shanti_Stupa.JPG'
};

function heroMarkup() {
  return `
    <section class="hero">
      <div class="container-wide">
        <div class="hero-shell">
          <div class="hero-media"><img src="${HERO_IMAGE}" alt="Leh city and the Himalaya seen from Shanti Stupa" fetchpriority="high" width="1600" height="900"></div>
          <span class="hero-credit">Leh, Ladakh · Wikimedia Commons · CC BY-SA</span>
          <div class="hero-content">
            <div class="hero-kicker">
              <span class="hero-badge"><span class="dot"></span>Honest data, clearly labelled</span>
              <span class="hero-badge">Made for India</span>
            </div>
            <h1>India, <em>woven</em> around the way you travel.</h1>
            <p class="hero-sub">Compare a train and a flight, break a long journey with a night in Jaipur, or let the planner draft four slow days in Rishikesh — then decide, with every price and schedule labelled for what it really is.</p>
            <div class="hero-meta">
              <span>${icon('map')} 37 destination guides</span>
              <span>${icon('train-front')} Multimodal route comparison</span>
              <span>${icon('sparkles')} AI drafts, not invented facts</span>
            </div>
          </div>
          <span class="hero-scroll">Scroll to plan ↓</span>
        </div>
        <form class="search-panel" id="home-route-search" novalidate>
          ${createComboMarkup({ name: 'origin', id: 'home-origin', label: 'From', placeholder: 'Delhi, Mumbai, Kochi…' })}
          ${createComboMarkup({ name: 'destination', id: 'home-destination', label: 'To', placeholder: 'Where are you headed?' })}
          <div class="field">
            <label for="home-date">Travel date</label>
            <input class="input" id="home-date" name="date" type="date" value="${addDaysIso(todayIso(), 14)}" min="${todayIso()}">
          </div>
          <div class="field">
            <label for="home-priority">What matters most?</label>
            <select class="select" id="home-priority" name="priority">
              <option value="balanced">Balanced choice</option>
              <option value="cheapest">Lowest fare</option>
              <option value="fastest">Shortest journey</option>
              <option value="comfort">Most comfortable</option>
              <option value="fewest-transfers">Fewest changes</option>
            </select>
          </div>
          <button class="btn btn-primary" type="submit">${icon('search')}Compare</button>
        </form>
        <p class="search-panel-note">${icon('info')} Route options come from curated corridors and are labelled DEMO or ESTIMATED. TripWeaver never shows invented train numbers, fares or seat availability as live.</p>
      </div>
    </section>
  `;
}

const TRUST_ITEMS = [
  { iconName: 'badge-check', title: 'Data you can read', body: 'Live, scheduled, estimated and demo content wear different labels everywhere.' },
  { iconName: 'route', title: 'Journeys, not just lists', body: 'Compare door-to-door time, changes, buffers, comfort and cost across modes.' },
  { iconName: 'brain', title: 'AI as a drafting tool', body: 'Gemini output is validated and falls back to a deterministic planner. Prices stay estimates.' },
  { iconName: 'external-link', title: 'Book with the source', body: 'No hidden checkout. We send you to the partner that owns the inventory and the contract.' }
];

const STEPS = [
  { title: 'Set the shape of the trip', body: 'Choose a destination, travel dates and the priorities that actually matter — fewer changes, lower cost, more comfort.' },
  { title: 'Compare honest options', body: 'See curated corridors side by side, with minimum transfer buffers, realistic road routing and clearly marked estimates.' },
  { title: 'Build, save and adapt', body: 'Edit the AI draft day by day, track spending, invite your group to vote, and export a calendar file when the plan feels right.' }
];

function sectionHead(eyebrow, title, copy, link = null) {
  return `
    <div class="section-head">
      <div>
        <span class="eyebrow">${escapeHtml(eyebrow)}</span>
        <h2>${escapeHtml(title)}</h2>
        <p>${escapeHtml(copy)}</p>
      </div>
      ${link ? `<a class="btn btn-ghost" href="${link.href}">${escapeHtml(link.label)} ${icon('arrow-right')}</a>` : ''}
    </div>
  `;
}

export const homePage = {
  title: 'TripWeaver India — plan India with honest data',
  async render() {
    return `
      ${heroMarkup()}
      <section class="section-tight">
        <div class="container">
          <div class="trust-strip">
            ${TRUST_ITEMS.map((item) => `
              <div class="trust-item">
                <span class="icon-disc sm">${icon(item.iconName)}</span>
                <div><h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(item.body)}</p></div>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          ${sectionHead('Where to next', 'Places worth the detour', 'Editor-curated guides with realistic day budgets, local food, hidden corners and practical stays. Every guide tells you how it was made.', { href: '#/explore', label: 'Explore all destinations' })}
          <div id="home-featured" class="grid-3">${destinationCardSkeleton(6)}</div>
        </div>
      </section>

      <section class="section section-alt">
        <div class="container">
          ${sectionHead('Travel by feeling', 'Choose a rhythm, not a ranking', 'Every destination can be a quick break or a slow stay. Start with the landscape and mood you want.')}
          <div id="home-categories" class="grid-4"></div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="split home-intro">
            <div class="home-intro-copy">
              <span class="eyebrow">A different kind of planner</span>
              <h2>Built around the questions that actually matter on an Indian trip.</h2>
              <p>How long is the connection at the junction? Does the hill road take six hours or nine? Is the “best time to visit” based on weather, crowds or a festival? TripWeaver separates editorial guidance, live weather and computed estimates instead of blending them into one confident number.</p>
              <div class="capability-list mt-3">
                <span class="capability">${icon('check')}Rail corridors with realistic departure windows and transfer buffers</span>
                <span class="capability">${icon('check')}OpenStreetMap road routing through OSRM, with clear fallback behaviour</span>
                <span class="capability">${icon('check')}Weather from Open-Meteo and nearby places from Overpass — fetched live</span>
                <span class="capability">${icon('check')}A deterministic planner that works with no AI key at all</span>
              </div>
              <div class="page-hero-actions">
                <a class="btn btn-primary" href="#/planner">${icon('sparkles')}Draft a trip</a>
                <a class="btn btn-ghost" href="#/about">${icon('book-open')}How the data works</a>
              </div>
            </div>
            <div class="home-collage">
              <div class="photo p1"><img src="https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg/1920px-East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg" alt="Hawa Mahal, Jaipur" loading="lazy"></div>
              <div class="photo p2"><img src="https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Munnar_Overview.jpg/1920px-Munnar_Overview.jpg" alt="Tea hills of Munnar" loading="lazy"></div>
              <span class="stamp">Guides, not guesswork · since 2026</span>
            </div>
          </div>
        </div>
      </section>

      <section class="section-tight">
        <div class="container">
          <div class="ai-feature">
            <div class="ai-feature-grid">
              <div>
                <span class="eyebrow">TripWeaver AI</span>
                <h2>Give it a sentence. Get a draft you can actually edit.</h2>
                <p class="mt-2">Tell the planner who is travelling, what you love and what you can spend. It returns a day-by-day draft with realistic timings, curated places and an estimated budget. If Gemini is not configured, the deterministic planner takes over — and says so.</p>
                <div class="page-hero-actions">
                  <a class="btn btn-white" href="#/planner">${icon('wand-sparkles')}Plan with AI</a>
                  <a class="btn btn-ghost" style="color:#fff;border-color:rgba(255,255,255,.28)" href="#/assistant">Ask a question</a>
                </div>
                <p class="tiny mt-3" style="color:rgba(255,255,255,.45)">Drafts never claim live prices, seat availability or confirmed hotel inventory. Verify before you book.</p>
              </div>
              <div class="ai-mock" aria-hidden="true">
                <div class="ai-mock-head">
                  <div>
                    <div class="ai-mock-title">Four slow days in Rishikesh</div>
                    <span class="tiny" style="color:rgba(255,255,255,.45)">Rule-based draft · 2 travellers · ₹26,600 est.</span>
                  </div>
                  ${statusBadge('RULE_BASED', 'Draft')}
                </div>
                <div class="ai-mock-day">
                  <span class="ai-day-no">01</span>
                  <div><h4>Arrive, then exhale</h4><p>Train to Haridwar · shared auto · Ganga aarti at Parmarth Niketan</p></div>
                </div>
                <div class="ai-mock-day">
                  <span class="ai-day-no">02</span>
                  <div><h4>Riverside walk and cafés</h4><p>Laxman Jhula · Neer Garh waterfall · Tapovan dinner</p></div>
                </div>
                <div class="ai-mock-day">
                  <span class="ai-day-no">03</span>
                  <div><h4>Rafting, weather permitting</h4><p>Morning rapids · rest afternoon · optional yoga session</p></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          ${sectionHead('Three steps', 'From a vague idea to a trip you can defend', 'No black-box magic. Every step is editable, shareable and exportable.')}
          <div class="steps">
            ${STEPS.map((step) => `<div class="step-card"><h3>${escapeHtml(step.title)}</h3><p>${escapeHtml(step.body)}</p></div>`).join('')}
          </div>
        </div>
      </section>

      <section class="section-tight">
        <div class="container">
          <div class="home-map-wrap">
            <div class="card home-map-copy">
              <span class="eyebrow">The map</span>
              <h2 style="margin-top:10px">India is bigger than a list.</h2>
              <p class="mt-2 small muted">Plot the guides, notice the distances, then open a journey comparison. Map data is live from OpenStreetMap; destination pins are curated editorial entries.</p>
              <div class="quick-grid mt-3">
                <a class="quick-link" href="#/routes">${icon('route')}Compare a journey</a>
                <a class="quick-link" href="#/road-trip">${icon('car-front')}Cost a road trip</a>
                <a class="quick-link" href="#/hidden-gems">${icon('gem')}Find a hidden gem</a>
                <a class="quick-link" href="#/festivals">${icon('calendar-heart')}Time a festival</a>
              </div>
              <div class="data-note mt-3">${icon('map-pin')} Map tiles © OpenStreetMap contributors. Pins show curated destinations, not live availability.</div>
            </div>
            <div class="map-panel">
              <div class="map" id="home-map" aria-label="Map of featured destinations across India"></div>
              <div class="map-chip-row"><span class="map-chip">${icon('compass')} Featured guides</span></div>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="editorial-band">
            <div class="copy">
              <span class="eyebrow">Beyond the highlight reel</span>
              <h2>Some of the best trips are the ones you nearly skipped.</h2>
              <p class="small muted">A Champaran village walk, the craft lanes of Bhuj, a monastery morning in Spiti. Hidden gems are flagged as offbeat for a reason: fewer facilities, more planning, and a much quieter kind of reward.</p>
              <div class="page-hero-actions">
                <a class="btn btn-primary" href="#/hidden-gems">${icon('gem')}Browse hidden gems</a>
                <a class="btn btn-ghost" href="#/experiences">See experiences</a>
              </div>
            </div>
            <div class="photo"><img src="https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Rann_of_Kutch_-_White_Desert.jpg/1920px-Rann_of_Kutch_-_White_Desert.jpg" alt="White salt desert of the Rann of Kutch" loading="lazy"></div>
          </div>
        </div>
      </section>

      <section class="section-tight">
        <div class="container">
          ${sectionHead('The calendar', 'A festival can be the reason', 'Windows and official sources, not fake countdowns. Always confirm on the organiser’s site before you lock travel.', { href: '#/festivals', label: 'All festivals' })}
          <div id="home-festivals" class="grid-3"></div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="split">
            <div>
              <span class="eyebrow">Read the labels</span>
              <h2>We would rather be clear than sound certain.</h2>
              <p class="lede mt-2">Every important number gets one of four labels. If something cannot be verified live, it does not pretend to be.</p>
              <div class="page-hero-actions">
                <a class="btn btn-ghost" href="#/about">${icon('shield-check')}Read the data policy</a>
              </div>
            </div>
            <div>${statusLegend()}</div>
          </div>
        </div>
      </section>

      <section class="section-tight">
        <div class="container">
          <div class="welcome-strip">
            <div>
              <span class="eyebrow">Your next trip starts here</span>
              <h2>Bring the people. We’ll keep the plan honest.</h2>
              <p>Save destinations, build shared itineraries, split expenses and keep live weather close to the plan.</p>
            </div>
            <div class="row">
              <a class="btn btn-primary" href="#/planner">${icon('sparkles')}Start planning</a>
              <a class="btn btn-ghost" href="#/login">Sign in</a>
            </div>
          </div>
        </div>
      </section>
    `;
  },

  async mount(root) {
    const form = root.querySelector('#home-route-search');
    let cities = [];
    let destinations = [];
    try {
      const [cityData, destinationData] = await Promise.all([
        api.get('/routes/cities', { auth: false }),
        api.get('/destinations', { auth: false })
      ]);
      cities = cityData.items || [];
      destinations = destinationData.items || [];
    } catch (error) {
      toast('We could not load the city pickers. You can still browse destinations.', { type: 'warning' });
    }
    attachCombo(form.querySelector('[data-combo="origin"]').parentElement, cities, { getMeta: (city) => city.stateId?.replace(/-/g, ' ') || '' });
    attachCombo(form.querySelector('[data-combo="destination"]').parentElement, destinations, { getMeta: (destination) => destination.stateName || '' });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const origin = comboValue(form, 'origin');
      const destination = comboValue(form, 'destination');
      if (!origin || !destination) {
        toast('Choose both a starting city and a destination from the suggestions.', { type: 'warning' });
        return;
      }
      if (origin === destination) {
        toast('Origin and destination need to be different.', { type: 'warning' });
        return;
      }
      const date = form.querySelector('[name="date"]').value;
      const priority = form.querySelector('[name="priority"]').value;
      navigate(`/routes?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&date=${encodeURIComponent(date)}&priority=${encodeURIComponent(priority)}&autorun=1`);
    });

    const featuredHost = root.querySelector('#home-featured');
    const catHost = root.querySelector('#home-categories');
    const festivalHost = root.querySelector('#home-festivals');
    try {
      const [featured, trending, categories, festivals] = await Promise.all([
        api.get('/destinations?featured=true&limit=6', { auth: false }),
        api.get('/destinations?trending=true&limit=8', { auth: false }),
        api.get('/meta', { auth: false }).then((meta) => meta.categories || []).catch(() => []),
        api.get('/festivals?limit=3', { auth: false }).catch(() => ({ items: [] }))
      ]);
      const items = (featured.items?.length ? featured.items : trending.items) || [];
      featuredHost.innerHTML = items.length
        ? items.map((destination) => destinationCard(destination, { saved: store.isSaved('destinations', destination.id) })).join('')
        : emptyState({ title: 'No guides available yet', body: 'The destination catalogue could not be loaded.', action: { label: 'Retry', href: '#/' } });
      refreshIcons(featuredHost);

      catHost.innerHTML = categories.slice(0, 8).map((category) => {
        const credit = category.imageCredit;
        return `
        <a class="category-card" href="#/explore?category=${encodeURIComponent(category.id)}">
          <img src="${escapeHtml(category.image || '/assets/img/placeholder.svg')}" alt="${escapeHtml(category.name)}" loading="lazy">
          <span class="count">${category.count || 0} guides</span>
          <div>
            <h3>${escapeHtml(category.name)}</h3>
            <p>${escapeHtml(category.description || '')}</p>
            ${credit ? `<span class="category-credit"${credit.sourceUrl ? ` title="${escapeHtml(credit.sourceUrl)}"` : ''}>Photo: ${creditLine(credit)}</span>` : ''}
          </div>
        </a>`;
      }).join('');

      if (festivalHost) {
        const rows = festivals.items || [];
        festivalHost.innerHTML = rows.length ? rows.map(festivalCard).join('') : `<p class="muted small">Festival data is unavailable right now.</p>`;
      }

      const mapEl = root.querySelector('#home-map');
      if (mapEl) {
        if (window.L) {
          const map = createMap(mapEl, { center: [22.8, 79.2], zoom: 4.6 });
          if (map) {
            const pins = [...items, ...(trending.items || [])].filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index).slice(0, 14);
            addDestinationMarkers(map, pins.map((destination) => ({ ...destination, href: `#/destination/${destination.id}` })));
          } else {
            mapFallbackText(mapEl);
          }
        } else {
          mapFallbackText(mapEl);
        }
      }
    } catch (error) {
      featuredHost.innerHTML = errorState(error, { retryId: 'home-retry' });
      root.querySelector('#home-retry')?.addEventListener('click', () => {
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      catHost.innerHTML = '';
    }

    const savedHandler = async (event) => {
      const button = event.target.closest('[data-save-destination]');
      if (!button) return;
      if (!store.isAuthed) {
        toast('Sign in to save destinations to your account.', { type: 'info', action: { label: 'Sign in', onClick: () => navigate('/login') } });
        return;
      }
      const id = button.dataset.saveDestination;
      const saved = store.isSaved('destinations', id);
      try {
        if (saved) await api.delete(`/profile/saved/destinations/${id}`);
        else await api.post('/profile/saved/destinations', { destinationId: id });
        store.markSaved('destinations', id, !saved);
        button.classList.toggle('saved', !saved);
        button.setAttribute('aria-pressed', String(!saved));
        toast(saved ? 'Removed from saved destinations.' : 'Saved to your destinations.', { type: 'success' });
      } catch (error) {
        toast(error.message, { type: 'error' });
      }
    };
    root.addEventListener('click', savedHandler);
    return () => root.removeEventListener('click', savedHandler);
  }
};

register('/', homePage);
