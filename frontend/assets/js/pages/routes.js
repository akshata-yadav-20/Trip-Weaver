/* Journey comparison, multimodal search, break-journey builder and road-trip costs */

import { api, queryString } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate, replaceQuery, parseLocation } from '../lib/router.js';
import {
  escapeHtml, icon, inr, minutesLabel, formatDate, formatDateShort, todayIso, addDaysIso,
  refreshIcons, statusBadge, titleCase
} from '../lib/utils.js';
import { createComboMarkup, attachCombo, comboValue } from '../lib/combo.js';
import { pageHero, emptyState, errorState, toast, modal, inlineLoader, setButtonLoading } from '../lib/ui.js';
import { createMap, drawRouteOption, drawRoadGeometry, mapFallbackText, fitPoints } from '../lib/map.js';
import { quickPartnerRedirect } from '../lib/booking.js';

const PRIORITIES = [
  ['balanced', 'Balanced choice'],
  ['cheapest', 'Lowest fare'],
  ['fastest', 'Shortest journey'],
  ['comfort', 'Most comfortable'],
  ['fewest-transfers', 'Fewest changes']
];

const MODE_ICON = {
  train: 'train-front', flight: 'plane', bus: 'bus-front', cab: 'car-taxi-front',
  'self-drive': 'car-front', walk: 'footprints', metro: 'tram-front', ferry: 'ship'
};

const PARTNER_LABELS = {
  irctc: 'IRCTC', 'makemytrip-flights': 'MakeMyTrip', easemytrip: 'EaseMyTrip',
  redbus: 'redBus', abhibus: 'AbhiBus', ola: 'Ola', uber: 'Uber', 'google-maps': 'Google Maps'
};

function tabs(active) {
  const items = [
    ['compare', 'Compare journeys', '/routes'],
    ['multimodal', 'Multimodal', '/routes?tab=multimodal'],
    ['break', 'Break the journey', '/routes?tab=break']
  ];
  return `<div class="itinerary-tabs" role="tablist" aria-label="Journey tools">
    ${items.map(([id, label, href]) => `<a role="tab" href="#${href}" aria-selected="${active === id}" class="${active === id ? 'active' : ''}">${escapeHtml(label)}</a>`).join('')}
  </div>`;
}

function searchForm({ cities, origin, destination, date, priority, maxTransfers = 1, multiline = false }) {
  return `
    <form class="card route-search" id="route-form">
      <div class="form-grid">
        ${createComboMarkup({ name: 'origin', id: 'route-origin', label: 'From', placeholder: 'Delhi, Mumbai, Kochi…', value: origin?.name || '', required: true })}
        ${createComboMarkup({ name: 'destination', id: 'route-destination', label: 'To', placeholder: 'Where are you going?', value: destination?.name || '', required: true })}
        <div class="field">
          <label for="route-date">Travel date</label>
          <input class="input" id="route-date" name="date" type="date" value="${escapeHtml(date)}" min="${todayIso()}" required>
        </div>
        <div class="field">
          <label for="route-priority">Priority</label>
          <select class="select" id="route-priority" name="priority">
            ${PRIORITIES.map(([id, label]) => `<option value="${id}" ${priority === id ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('')}
          </select>
        </div>
        ${multiline ? `<input type="hidden" name="maxTransfers" value="2">` : `
          <div class="field">
            <label for="route-transfers">Changes allowed</label>
            <select class="select" id="route-transfers" name="maxTransfers">
              <option value="0" ${Number(maxTransfers) === 0 ? 'selected' : ''}>Direct only</option>
              <option value="1" ${Number(maxTransfers) === 1 ? 'selected' : ''}>Up to one change</option>
              <option value="2" ${Number(maxTransfers) === 2 ? 'selected' : ''}>Up to two changes</option>
            </select>
          </div>`}
        <div class="field" style="align-self:end">
          <button class="btn btn-primary btn-block" type="submit">${icon('search')}Find journeys</button>
        </div>
      </div>
      <p class="tiny muted mt-2">${icon('info')} Corridors are generated from curated Indian city pairs. Fares are ESTIMATED and availability is never represented as live.</p>
    </form>
  `;
}

function modeDot(mode) {
  return `<span class="mode-dot" title="${escapeHtml(titleCase(mode))}" style="background:${{ train: '#0f766e', flight: '#d96830', bus: '#b98a37', cab: '#6d4ac4', 'self-drive': '#6d4ac4' }[mode] || '#6a7a80'}"></span>`;
}

function routeCard(option, index, selected) {
  const arrivalOffset = option.arrivalDateOffset > 0 ? ` <span class="tiny muted">+${option.arrivalDateOffset}d</span>` : '';
  return `
    <article class="card route-card ${selected ? 'selected' : ''}" data-route-card="${escapeHtml(option.id)}" data-index="${index}">
      <div class="route-top">
        <div>
          <div class="route-badges">
            ${statusBadge(option.dataStatus)}
            ${statusBadge('ESTIMATED', 'Fare estimated')}
            ${option.transfers === 0 ? '<span class="tag teal">Direct</span>' : `<span class="tag orange">${option.transfers} ${option.transfers === 1 ? 'change' : 'changes'}</span>`}
            ${option.totalWaitMin > 0 ? `<span class="tag">Wait ${minutesLabel(option.totalWaitMin)}</span>` : ''}
          </div>
          <div class="route-title">
            <h3>${escapeHtml(option.modeLabel)} ${option.transfers === 0 ? 'journey' : 'connection'}</h3>
          </div>
          <div class="route-modes">${option.modes.map(modeDot).join('')} ${escapeHtml(option.modes.map((mode) => titleCase(mode)).join(' + '))} · comfort ${Number(option.comfort).toFixed(1)}/10</div>
        </div>
        <div class="route-price">
          <div class="amount">${inr(option.totalFare)}</div>
          <div class="label">est. per person</div>
        </div>
      </div>

      <div class="route-legs">
        ${option.legs.map((leg, legIndex) => `
          ${legIndex > 0 ? `<div class="wait-row">${icon('clock')} Minimum connection buffer applied</div>` : ''}
          <div class="route-leg">
            <span class="icon-disc sm">${icon(MODE_ICON[leg.mode] || 'route')}</span>
            <div class="info">
              <h4>${escapeHtml(leg.fromName)} → ${escapeHtml(leg.toName)}</h4>
              <p>${escapeHtml(leg.operator)} · ${escapeHtml(leg.class || 'Standard')} · ${leg.distanceKm} km · ${escapeHtml(leg.note || 'Illustrative corridor')}</p>
            </div>
            <div class="time">${escapeHtml(leg.departureTime)} – ${escapeHtml(leg.arrivalTime)}${leg.dayOffset ? `<span class="tiny muted"> +${leg.dayOffset}d</span>` : ''}</div>
          </div>
        `).join('')}
      </div>

      <div class="route-foot">
        <div class="route-stats">
          <span>${icon('calendar')} <b>${formatDate(option.date, 'D MMM')}</b> ${escapeHtml(option.departureTime)} → ${escapeHtml(option.arrivalTime)}${arrivalOffset}</span>
          <span>${icon('clock')} <b>${minutesLabel(option.totalDurationMin)}</b> door to door</span>
          <span>${icon('map')} <b>${Number(option.totalDistanceKm).toLocaleString('en-IN')} km</b></span>
        </div>
        <div class="route-actions">
          <button type="button" class="btn btn-sm btn-ghost" data-compare="${escapeHtml(option.id)}" aria-pressed="${selected}">${icon(selected ? 'check-square' : 'square')}Compare</button>
          <button type="button" class="btn btn-sm btn-ghost" data-save-route="${index}">${icon('bookmark')}Save</button>
          <button type="button" class="btn btn-sm btn-soft" data-show-map="${index}">${icon('map')}Map</button>
          <button type="button" class="btn btn-sm btn-primary" data-book-route="${index}">${icon('external-link')}Book with partner</button>
        </div>
      </div>
      <details class="mt-2">
        <summary class="small muted" style="cursor:pointer">What this option is, and is not</summary>
        <div class="prose tiny mt-1">
          <p>${escapeHtml(option.meta?.note || '')}</p>
          <ul>${(option.warnings || []).map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')}</ul>
        </div>
      </details>
    </article>
  `;
}

function compareBar(selected) {
  if (!selected.length) return '';
  return `
    <div class="selected-compare-bar" role="region" aria-label="Selected journeys">
      <span class="small"><strong>${selected.length}</strong> selected · fares are estimates, not quotes</span>
      <div class="row">
        <button type="button" class="btn btn-sm btn-white" id="open-compare">${icon('columns-3')}Compare side by side</button>
        <button type="button" class="btn btn-sm btn-ghost" id="clear-compare" style="color:var(--bg)">Clear</button>
      </div>
    </div>
  `;
}

function comparisonModal(options) {
  const rows = [
    ['Mode', (option) => escapeHtml(option.modeLabel)],
    ['Date', (option) => escapeHtml(formatDate(option.date, 'ddd, D MMM'))],
    ['Departs', (option) => `${escapeHtml(option.departureTime)} <span class="tiny muted">${escapeHtml(formatDate(option.date, 'D MMM'))}</span>`],
    ['Arrives', (option) => `${escapeHtml(option.arrivalTime)}${option.arrivalDateOffset ? ` <span class="tiny muted">+${option.arrivalDateOffset}d</span>` : ''}`],
    ['Duration', (option) => minutesLabel(option.totalDurationMin)],
    ['Changes', (option) => String(option.transfers)],
    ['Wait', (option) => option.totalWaitMin ? minutesLabel(option.totalWaitMin) : '—'],
    ['Comfort', (option) => `${Number(option.comfort).toFixed(1)} / 10`],
    ['Fare', (option) => `<strong>${inr(option.totalFare)}</strong> <span class="tiny muted">est. pp</span>`],
    ['Data', (option) => statusBadge(option.dataStatus)],
    ['Legs', (option) => option.legs.map((leg) => `${escapeHtml(leg.modeLabel)} ${escapeHtml(leg.departureTime)}`).join('<br>')]
  ];
  const instance = modal({
    title: 'Side-by-side journey comparison',
    size: 'lg',
    body: `
      <div class="table-wrap">
        <table class="compare-table">
          <thead><tr><th>Detail</th>${options.map((option, index) => `<th>Option ${index + 1}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(([label, render]) => `<tr><th scope="row">${label}</th>${options.map((option) => `<td>${render(option)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="data-note mt-3">${icon('info')} TripWeaver does not hold inventory. Reconfirm departure terminals, fares and availability with the booking partner and official operator before paying.</div>
    `,
    footer: '<button type="button" class="btn btn-ghost" data-close>Close</button>',
    onMount: (dialog) => dialog.querySelector('[data-close]').addEventListener('click', instance.close)
  });
}

export const routesPage = {
  title: 'Compare journeys — TripWeaver',
  async render(ctx) {
    const tab = ['compare', 'multimodal', 'break'].includes(ctx.query.tab) ? ctx.query.tab : 'compare';
    if (tab === 'break') return breakRender(ctx);
    return `
      ${pageHero({
        eyebrow: 'Journeys',
        title: tab === 'multimodal' ? 'Mix the train, the flight and the last mile.' : 'Compare the journey, not just the ticket.',
        lede: tab === 'multimodal'
          ? 'Find connections that use more than one mode, with minimum transfer buffers applied. Every option is an illustrative corridor — never a live seat or fare.'
          : 'See door-to-door time, changes, waits, comfort and estimated cost across rail, air, bus, cab and self-drive. Then let the plan choose itself.',
        actions: `<a class="btn btn-ghost" href="#/road-trip">${icon('car-front')}Cost a road trip</a><a class="btn btn-ghost" href="#/planner">${icon('sparkles')}Draft an itinerary</a>`
      })}
      <section class="section-tight">
        <div class="container">
          ${tabs(tab)}
          <div id="route-form-host" class="mt-3">${inlineLoader('Loading cities…')}</div>
          <div id="route-results" class="mt-3"></div>
          <div id="route-compare-bar"></div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const tab = ['compare', 'multimodal', 'break'].includes(ctx.query.tab) ? ctx.query.tab : 'compare';
    if (tab === 'break') return breakMount(ctx, root);
    const formHost = root.querySelector('#route-form-host');
    const resultsHost = root.querySelector('#route-results');
    const barHost = root.querySelector('#route-compare-bar');
    let cities = [];
    let destinations = [];
    try {
      const [data, destinationData] = await Promise.all([
        api.get('/routes/cities', { auth: false }),
        api.get('/destinations?limit=48', { auth: false })
      ]);
      cities = data.items || [];
      destinations = destinationData.items || [];
    } catch (error) {
      formHost.innerHTML = errorState(error, { retryId: 'route-cities-retry' });
      formHost.querySelector('#route-cities-retry')?.addEventListener('click', () => window.dispatchEvent(new HashChangeEvent('hashchange')));
      return;
    }
    /* The home picker sends destination ids; journey corridors are city-based.
     * Map an offbeat destination (Spiti, Kutch, Andaman) to its gateway city. */
    const resolveCity = (id) => {
      if (!id) return null;
      if (cities.some((city) => city.id === id)) return id;
      return destinations.find((destination) => destination.id === id)?.cityId || null;
    };
    const requestedOrigin = resolveCity(ctx.query.origin);
    const requestedDestination = resolveCity(ctx.query.destination);
    if (ctx.query.origin && !requestedOrigin) toast('That starting point is not in the curated city network; showing Delhi.', { type: 'info' });
    if (ctx.query.destination && !requestedDestination) toast('That destination has no curated city pair yet; showing Jaipur.', { type: 'info' });
    const origin = cities.find((city) => city.id === requestedOrigin) || cities.find((city) => city.id === 'delhi') || cities[0];
    const destination = cities.find((city) => city.id === requestedDestination) || cities.find((city) => city.id === 'jaipur') || cities[1];
    const date = ctx.query.date || addDaysIso(todayIso(), 14);
    const priority = PRIORITIES.some(([id]) => id === ctx.query.priority) ? ctx.query.priority : 'balanced';
    formHost.innerHTML = searchForm({ cities, origin, destination, date, priority, maxTransfers: ctx.query.maxTransfers || 1, multiline: tab === 'multimodal' });
    const form = formHost.querySelector('#route-form');
    attachCombo(form.querySelector('[data-combo="origin"]').parentElement, cities, { getMeta: (city) => titleCase(city.stateId), initialId: origin.id, getLabel: (city) => city.name });
    attachCombo(form.querySelector('[data-combo="destination"]').parentElement, cities, { getMeta: (city) => titleCase(city.stateId), initialId: destination.id, getLabel: (city) => city.name });

    const state = {
      origin, destination, date, priority,
      maxTransfers: Number(ctx.query.maxTransfers ?? 1),
      options: [], selected: new Set(), map: null, activeIndex: 0
    };

    const drawActive = () => {
      const mapEl = root.querySelector('#route-map');
      if (!mapEl || !state.options.length) return;
      if (!window.L) { mapFallbackText(mapEl); return; }
      if (!state.map) state.map = createMap(mapEl, { center: [22.8, 79.2], zoom: 4.6, scrollWheelZoom: false });
      if (!state.map) { mapFallbackText(mapEl); return; }
      const option = state.options[state.activeIndex];
      state.map.eachLayer((layer) => {
        if (layer.options?.className === 'tw-route-line' || layer instanceof window.L.Polyline || layer instanceof window.L.CircleMarker) {
          try { state.map.removeLayer(layer); } catch { /* ignore */ }
        }
      });
      if (option.geometry) drawRouteOption(state.map, option.geometry, { fit: true });
      else fitPoints(state.map, [[state.origin.lat, state.origin.lng], [state.destination.lat, state.destination.lng]], { maxZoom: 7 });
      const title = root.querySelector('#route-map-title');
      if (title) title.innerHTML = `${icon('route')} ${escapeHtml(option.modeLabel)} · ${minutesLabel(option.totalDurationMin)} · ${inr(option.totalFare)} est.`;
    };

    const renderResults = () => {
      if (!state.options.length) {
        resultsHost.innerHTML = emptyState({ iconName: 'search-x', title: `No curated corridor to ${state.destination.name} yet`, body: `We do not yet have a seeded journey from ${state.origin.name} to ${state.destination.name}. Try a nearby rail or airport hub, allow one change, or break the journey manually. These are illustrative corridors, never live inventory.`, action: { label: 'Explore destinations', href: '#/explore' } });
        barHost.innerHTML = '';
        return;
      }
      resultsHost.innerHTML = `
        <div class="route-layout">
          <div>
            <div class="between mb-2">
              <p class="results-count"><strong>${state.options.length}</strong> illustrative ${state.options.length === 1 ? 'option' : 'options'} · ${escapeHtml(origin.name)} → ${escapeHtml(destination.name)}</p>
              <div class="segmented" role="group" aria-label="Sort">
                <button type="button" class="active" data-sort="best">Best match</button>
                <button type="button" data-sort="cheap">Cheapest</button>
                <button type="button" data-sort="fast">Fastest</button>
              </div>
            </div>
            <div class="route-list" id="route-list">
              ${state.options.map((option, index) => routeCard(option, index, state.selected.has(option.id))).join('')}
            </div>
          </div>
          <aside class="sticky">
            <div class="map-panel">
              <div class="map map-tall" id="route-map" aria-label="Map of the selected journey"></div>
              <div class="map-chip-row"><span class="map-chip" id="route-map-title">${icon('route')} Select an option</span></div>
            </div>
            <div class="note-panel mt-2">
              <h4>How the route engine works</h4>
              <p>Seeded rail corridors, flights between airports, coach estimates and road routing are scored against your priority. Minimum transfer buffers are enforced. ${tab === 'multimodal' ? 'This view keeps only options with at least one change or mixed modes.' : ''}</p>
            </div>
          </aside>
        </div>
      `;
      refreshIcons(resultsHost);
      barHost.innerHTML = compareBar(state.options.filter((option) => state.selected.has(option.id)));
      requestAnimationFrame(drawActive);
    };

    const runSearch = async ({ push = true } = {}) => {
      const searchOrigin = comboValue(form, 'origin') || state.origin.id;
      const searchDestination = comboValue(form, 'destination') || state.destination.id;
      const searchDate = form.querySelector('[name="date"]').value;
      const searchPriority = form.querySelector('[name="priority"]').value;
      const maxTransfers = tab === 'multimodal' ? 2 : Number(form.querySelector('[name="maxTransfers"]')?.value ?? 1);
      if (!searchOrigin || !searchDestination) { toast('Choose both cities from the suggestions.', { type: 'warning' }); return; }
      if (searchOrigin === searchDestination) { toast('Origin and destination must be different.', { type: 'warning' }); return; }
      state.origin = cities.find((city) => city.id === searchOrigin) || state.origin;
      state.destination = cities.find((city) => city.id === searchDestination) || state.destination;
      state.date = searchDate;
      state.priority = searchPriority;
      state.maxTransfers = maxTransfers;
      state.selected.clear();
      resultsHost.innerHTML = `<div class="route-layout"><div class="stack">${inlineLoader('Scoring curated corridors…')}${'<div class="skeleton skeleton-card"></div>'.repeat(3)}</div><aside class="map-side"><div class="skeleton" style="height:360px;border-radius:16px"></div></aside></div>`;
      barHost.innerHTML = '';
      try {
        const path = tab === 'multimodal' ? '/routes/multimodal' : '/routes/compare';
        const data = await api.post(path, {
          origin: searchOrigin,
          destination: searchDestination,
          date: searchDate,
          priority: searchPriority,
          maxTransfers,
          includeGeometry: true
        }, { auth: false });
        state.options = data.options || [];
        if (tab === 'multimodal') state.options = state.options.filter((option) => option.transfers > 0 || option.modes.length > 1);
        state.activeIndex = 0;
        renderResults();
        if (push) replaceQuery({ origin: searchOrigin, destination: searchDestination, date: searchDate, priority: searchPriority, maxTransfers, tab: tab === 'compare' ? '' : tab, autorun: '' });
      } catch (error) {
        resultsHost.innerHTML = errorState(error, { retryId: 'route-retry' });
        resultsHost.querySelector('#route-retry')?.addEventListener('click', () => runSearch({ push: false }));
      }
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      runSearch();
    });

    resultsHost.addEventListener('click', async (event) => {
      const sortButton = event.target.closest('[data-sort]');
      if (sortButton) {
        const sort = sortButton.dataset.sort;
        state.options.sort((a, b) => sort === 'cheap' ? a.totalFare - b.totalFare : sort === 'fast' ? a.totalDurationMin - b.totalDurationMin : 0);
        resultsHost.querySelectorAll('[data-sort]').forEach((button) => button.classList.toggle('active', button === sortButton));
        renderResults();
        return;
      }
      const compareButton = event.target.closest('[data-compare]');
      if (compareButton) {
        const id = compareButton.dataset.compare;
        if (state.selected.has(id)) state.selected.delete(id);
        else {
          if (state.selected.size >= 4) { toast('Compare up to four journeys at a time.', { type: 'info' }); return; }
          state.selected.add(id);
        }
        const card = compareButton.closest('[data-route-card]');
        card?.classList.toggle('selected', state.selected.has(id));
        compareButton.setAttribute('aria-pressed', String(state.selected.has(id)));
        compareButton.innerHTML = `${icon(state.selected.has(id) ? 'check-square' : 'square')}Compare`;
        refreshIcons(compareButton);
        barHost.innerHTML = compareBar(state.options.filter((option) => state.selected.has(option.id)));
        return;
      }
      const mapButton = event.target.closest('[data-show-map]');
      if (mapButton) {
        state.activeIndex = Number(mapButton.dataset.showMap);
        state.options.forEach((option, index) => resultsHost.querySelector(`[data-index="${index}"]`)?.classList.toggle('selected', index === state.activeIndex));
        drawActive();
        root.querySelector('#route-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const saveButton = event.target.closest('[data-save-route]');
      if (saveButton) {
        if (!store.isAuthed) {
          toast('Sign in to save this journey.', { type: 'info', action: { label: 'Sign in', onClick: () => navigate(`/login?next=${encodeURIComponent(parseLocation().full)}`) } });
          return;
        }
        const option = state.options[Number(saveButton.dataset.saveRoute)];
        try {
          await api.post('/profile/saved/routes', {
            origin: state.origin.id,
            destination: state.destination.id,
            travelDate: state.date,
            priority: state.priority,
            mode: option.modeLabel,
            fare: option.totalFare,
            durationMin: option.totalDurationMin,
            note: `${option.transfers} change(s) · estimated`
          });
          toast('Journey saved to your account.', { type: 'success' });
        } catch (error) { toast(error.message, { type: 'error' }); }
        return;
      }
      const bookButton = event.target.closest('[data-book-route]');
      if (bookButton) {
        const option = state.options[Number(bookButton.dataset.bookRoute)];
        const partnerId = option.bookingPartnerIds?.[0];
        if (!partnerId) { toast('No booking partner is mapped to this corridor yet.', { type: 'info' }); return; }
        quickPartnerRedirect(partnerId, {
          origin: state.origin.name,
          destination: state.destination.name,
          departureDate: state.date
        });
      }
    });

    barHost.addEventListener('click', (event) => {
      if (event.target.closest('#open-compare')) {
        comparisonModal(state.options.filter((option) => state.selected.has(option.id)));
      }
      if (event.target.closest('#clear-compare')) {
        state.selected.clear();
        resultsHost.querySelectorAll('[data-route-card]').forEach((card) => card.classList.remove('selected'));
        resultsHost.querySelectorAll('[data-compare]').forEach((button) => {
          button.setAttribute('aria-pressed', 'false');
          button.innerHTML = `${icon('square')}Compare`;
        });
        barHost.innerHTML = '';
        refreshIcons(resultsHost);
      }
    });

    if (ctx.query.autorun === '1' || ctx.query.origin || ctx.query.destination) await runSearch({ push: false });
  }
};

/* ------------------------------------------------------------------ */
/* Break journey                                                       */
/* ------------------------------------------------------------------ */

function cityOptions(cities, selected) {
  return cities.map((city) => `<option value="${escapeHtml(city.id)}" ${city.id === selected ? 'selected' : ''}>${escapeHtml(city.name)}${city.airportCode ? ` · ${escapeHtml(city.airportCode)}` : ''}</option>`).join('');
}

function breakRender(ctx) {
  return `
    ${pageHero({
      eyebrow: 'Break the journey',
      title: 'Turn one long haul into a trip worth remembering.',
      lede: 'Add stops between your origin and destination. The planner schedules each leg, enforces connection buffers and prices the whole chain — with honest labels on every estimate.',
      actions: `<a class="btn btn-ghost" href="#/routes">${icon('route')}Compare direct journeys</a>`
    })}
    <section class="section-tight">
      <div class="container">
        ${tabs('break')}
        <div class="split mt-3" style="grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);align-items:start">
          <form id="break-form" class="card card-pad">
            <div class="form-grid">
              <div class="field"><label for="break-date">Start date</label><input class="input" id="break-date" name="startDate" type="date" value="${escapeHtml(ctx.query.startDate || addDaysIso(todayIso(), 14))}" min="${todayIso()}" required></div>
              <div class="field"><label for="break-priority">Priority</label><select class="select" id="break-priority" name="priority">${PRIORITIES.map(([id, label]) => `<option value="${id}" ${ctx.query.priority === id ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('')}</select></div>
              <div class="field"><label for="break-travellers">Travellers</label><input class="input" id="break-travellers" name="travellers" type="number" min="1" max="20" value="${escapeHtml(ctx.query.travellers || 2)}"></div>
            </div>
            <div class="divider-label">Your stops, in order</div>
            <div class="stop-builder" id="stop-builder">
              <div class="stop-row"><span class="stop-index">A</span><select class="select" data-stop="0" aria-label="Origin"><option value="">Loading cities…</option></select></div>
              <div class="stop-row"><span class="stop-index">1</span><select class="select" data-stop="1" aria-label="First stop"><option value="">Loading cities…</option></select></div>
              <div class="stop-row"><span class="stop-index">B</span><select class="select" data-stop="2" aria-label="Destination"><option value="">Loading cities…</option></select></div>
            </div>
            <div class="row mt-2">
              <button type="button" class="btn btn-sm btn-ghost" id="add-stop">${icon('plus')}Add another stop</button>
              <span class="tiny muted">Up to six stops. A stop cannot repeat.</span>
            </div>
            <div class="form-error" id="break-error" role="alert"></div>
            <button class="btn btn-primary mt-2" type="submit">${icon('route')}Build the chain</button>
            <p class="tiny muted mt-2">Every leg is a curated corridor estimate with a minimum connection buffer. This is not a timetable and does not reserve anything.</p>
          </form>
          <div class="stack">
            <div class="card card-pad">
              <h3>How transfers are handled</h3>
              <div class="prose small mt-2">
                <ul>
                  <li>Each connection includes a mode-specific minimum buffer — rail-to-rail, airport-to-airport, and cross-mode transfers are treated differently.</li>
                  <li>If the next departure is too soon, the planner moves it to the next day and shows the wait.</li>
                  <li>Overnight waits over eight hours are flagged. You may prefer to book a night stop instead.</li>
                  <li>Separate tickets mean separate risk. Reconfirm terminals and allow extra time for baggage and security.</li>
                </ul>
              </div>
            </div>
            <div class="note-panel">
              <h4>Try a route</h4>
              <p>Delhi → Jaipur → Udaipur, or Kochi → Munnar is a road leg and must be planned as a road trip. We only schedule legs where a curated corridor exists.</p>
            </div>
          </div>
        </div>
        <div id="break-results" class="mt-4"></div>
        <div id="break-map-wrap" class="map-panel mt-3" hidden>
          <div class="map map-tall" id="break-map" aria-label="Map of the break journey"></div>
          <div class="map-chip-row"><span class="map-chip">${icon('map')} Leg geometry from the route engine</span></div>
        </div>
      </div>
    </section>
  `;
}

function breakMount(ctx, root) {
  const form = root.querySelector('#break-form');
  const builder = root.querySelector('#stop-builder');
  const resultsHost = root.querySelector('#break-results');
  const errorHost = root.querySelector('#break-error');
  const mapWrap = root.querySelector('#break-map-wrap');
  let cities = [];
  let stopCount = 3;
  let stopValues = ['delhi', 'agra', 'jaipur'];

  const labels = ['A', 'B'];
  const renderIndex = (index, total) => {
    if (index === 0) return 'A';
    if (index === total - 1) return 'B';
    return String(index);
  };
  const fillSelects = () => {
    const selects = [...builder.querySelectorAll('[data-stop]')];
    selects.forEach((select, index) => {
      const current = stopValues[index] || select.value;
      select.innerHTML = `<option value="">Choose a city…</option>${cityOptions(cities, current)}`;
      if (!current && cities.length) {
        select.value = cities[index]?.id || cities[0].id;
      }
      stopValues[index] = select.value;
    });
  };
  const remember = () => {
    stopValues = [...builder.querySelectorAll('[data-stop]')].map((select) => select.value);
  };
  const renumber = () => {
    const selects = [...builder.querySelectorAll('[data-stop]')];
    selects.forEach((select, index) => {
      const row = select.closest('.stop-row');
      row.querySelector('.stop-index').textContent = renderIndex(index, selects.length);
      const remove = row.querySelector('[data-remove-stop]');
      if (remove) remove.hidden = selects.length <= 3;
    });
  };

  const renderRows = () => {
    builder.innerHTML = Array.from({ length: stopCount }, (_, index) => `
      <div class="stop-row">
        <span class="stop-index">${renderIndex(index, stopCount)}</span>
        <select class="select" data-stop="${index}" aria-label="Stop ${index + 1}"><option value="">Choose a city…</option></select>
        ${index > 0 && index < stopCount - 1 ? `<button type="button" class="icon-btn" data-remove-stop="${index}" aria-label="Remove stop">${icon('x')}</button>` : '<span style="width:34px"></span>'}
      </div>
    `).join('');
    fillSelects();
    renumber();
    refreshIcons(builder);
  };

  api.get('/routes/cities', { auth: false }).then((data) => {
    cities = data.items || [];
    stopValues = ['delhi', 'agra', 'jaipur'].filter((id) => cities.some((city) => city.id === id));
    renderRows();
  }).catch((error) => {
    errorHost.textContent = error.message;
  });

  root.querySelector('#add-stop')?.addEventListener('click', () => {
    if (stopCount >= 6) { toast('Six stops is the maximum for one chain.', { type: 'info' }); return; }
    remember();
    stopCount += 1;
    stopValues.splice(stopCount - 2, 0, cities.find((city) => !stopValues.includes(city.id))?.id || '');
    renderRows();
  });
  builder.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-remove-stop]');
    if (!remove) return;
    remember();
    stopValues.splice(Number(remove.dataset.removeStop), 1);
    stopCount = Math.max(3, stopCount - 1);
    renderRows();
  });
  builder.addEventListener('change', () => remember());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorHost.textContent = '';
    const stops = [...builder.querySelectorAll('[data-stop]')].map((select) => select.value);
    if (stops.some((id) => !id)) { errorHost.textContent = 'Choose a city for every stop.'; return; }
    if (new Set(stops).size !== stops.length) { errorHost.textContent = 'A stop cannot repeat. Remove the duplicate city.'; return; }
    const button = form.querySelector('button[type="submit"]');
    setButtonLoading(button, true);
    resultsHost.innerHTML = inlineLoader('Scheduling each leg…');
    mapWrap.hidden = true;
    try {
      const data = await api.post('/routes/break-journey', {
        stops,
        startDate: form.querySelector('[name="startDate"]').value,
        priority: form.querySelector('[name="priority"]').value,
        travellers: Number(form.querySelector('[name="travellers"]').value) || 1
      }, { auth: false });
      renderBreakResult(data, resultsHost, mapWrap, root);
      replaceQuery({ tab: 'break', startDate: data.startDate, priority: data.priority, travellers: data.travellers });
    } catch (error) {
      resultsHost.innerHTML = errorState(error, { retryId: 'break-retry' });
      resultsHost.querySelector('#break-retry')?.addEventListener('click', () => form.requestSubmit());
    } finally {
      setButtonLoading(button, false);
    }
  });
}

function renderBreakResult(data, host, mapWrap, root) {
  if (!data.feasible || !data.legs?.length) {
    host.innerHTML = `<div class="data-note warn">${icon('alert-triangle')} ${escapeHtml(data.error || 'No feasible chain was found for those stops.')}</div>`;
    return;
  }
  host.innerHTML = `
    <div class="between" style="align-items:flex-start">
      <div>
        <span class="eyebrow">The chain</span>
        <h2 class="mt-1">${escapeHtml(data.stops.map((stop) => stop.name).join(' → '))}</h2>
        <p class="small muted mt-1">${escapeHtml(formatDate(data.startDate, 'ddd, D MMM YYYY'))} · ${data.travellers} ${data.travellers === 1 ? 'traveller' : 'travellers'} · ${escapeHtml(titleCase(data.priority))} priority</p>
      </div>
      <div class="result-summary" style="margin:0">
        <div class="result-chip"><span>Party estimate</span><strong>${inr(data.totalFare)}</strong></div>
        <div class="result-chip"><span>Journey time</span><strong>${minutesLabel(data.totalDurationMin)}</strong></div>
        <div class="result-chip"><span>Connection wait</span><strong>${data.totalWaitMin ? minutesLabel(data.totalWaitMin) : '—'}</strong></div>
      </div>
    </div>
    <div class="timeline mt-3">
      ${data.legs.map((leg, index) => {
        const best = leg.best;
        return `
          <div class="timeline-item ${index % 2 ? 'orange' : ''}">
            <div class="between" style="align-items:flex-start;gap:14px;flex-wrap:wrap">
              <div>
                <span class="tiny muted">Leg ${index + 1} · ${escapeHtml(formatDate(leg.date, 'ddd, D MMM'))}</span>
                <h4>${escapeHtml(leg.fromName)} → ${escapeHtml(leg.toName)}</h4>
              </div>
              ${best ? `<span class="route-price"><span class="amount" style="font-size:1.2rem">${inr(best.totalFare)}</span> <span class="label">est. pp</span></span>` : ''}
            </div>
            ${best ? `
              <p class="mt-1">${escapeHtml(best.modeLabel)} · ${escapeHtml(best.departureTime)}–${escapeHtml(best.arrivalTime)} · ${minutesLabel(best.totalDurationMin)} · ${best.transfers} change(s)</p>
              <div class="route-badges mt-1">${statusBadge(best.dataStatus)}${statusBadge('ESTIMATED', 'Fare estimated')}${best.legs.map((item) => `<span class="tag">${escapeHtml(item.operator)}</span>`).join('')}</div>
              <details class="mt-1"><summary class="small muted" style="cursor:pointer">Leg detail</summary><div class="prose tiny mt-1"><ul>${best.legs.map((item) => `<li>${escapeHtml(item.fromName)} → ${escapeHtml(item.toName)} · ${escapeHtml(item.modeLabel)} ${escapeHtml(item.departureTime)}–${escapeHtml(item.arrivalTime)} · ${inr(item.fare)} est.</li>`).join('')}</ul></div></details>
            ` : `<div class="data-note warn mt-2">${icon('alert-triangle')} ${escapeHtml(leg.error || 'No connection found on this leg.')}</div>`}
          </div>
        `;
      }).join('')}
    </div>
    ${data.stopovers?.length ? `
      <div class="card card-pad mt-3">
        <h3>Stopovers the planner inserted</h3>
        <div class="stack-sm mt-2">${data.stopovers.map((stop) => `<div class="hp-row"><div><h4>${escapeHtml(stop.name || stop.cityName || 'Stop')}</h4><p>${escapeHtml(stop.note || 'Scheduled between legs.')}</p></div><span class="tag">${escapeHtml(stop.date || '')}</span></div>`).join('')}</div>
      </div>` : ''}
    <div class="data-note warn mt-3">${icon('alert-triangle')} ${(data.warnings || ['Illustrative chain. Reconfirm every leg with the operator.']).map(escapeHtml).join(' ')}</div>
    <div class="row mt-3">
      <button type="button" class="btn btn-primary" id="break-save-trip">${icon('sparkles')}Turn this into an itinerary draft</button>
      <button type="button" class="btn btn-ghost" id="break-share">${icon('share-2')}Share this chain</button>
    </div>
  `;
  refreshIcons(host);
  mapWrap.hidden = false;
  const mapEl = root.querySelector('#break-map');
  if (window.L && mapEl) {
    const map = createMap(mapEl, { center: [22, 79], zoom: 4.5, scrollWheelZoom: false });
    const points = (data.stops || []).filter((stop) => Number.isFinite(Number(stop.lat)) && Number.isFinite(Number(stop.lng)));
    if (points.length > 1) {
      const coords = points.map((stop) => [Number(stop.lat), Number(stop.lng)]);
      window.L.polyline(coords, { color: '#0f766e', weight: 4, opacity: 0.85, dashArray: '6 6' }).addTo(map);
      points.forEach((stop) => {
        window.L.circleMarker([Number(stop.lat), Number(stop.lng)], { radius: 6, color: '#fff', weight: 2, fillColor: '#0b1d2a', fillOpacity: 1 })
          .addTo(map)
          .bindTooltip(stop.name, { permanent: false });
      });
      fitPoints(map, coords, { maxZoom: 9, padding: [40, 40] });
      mapEl.insertAdjacentHTML('beforeend', '<div class="map-fallback" style="position:absolute;left:10px;bottom:10px;z-index:500;background:rgba(255,255,255,.92);color:#334;padding:5px 8px;border-radius:6px;font-size:.65rem">Straight-line overview; per-leg geometry is not returned by this endpoint.</div>');
    } else {
      mapFallbackText(mapEl, 'No coordinates were returned for this chain.');
    }
  } else if (mapEl) {
    mapFallbackText(mapEl);
  }
  host.querySelector('#break-save-trip')?.addEventListener('click', () => {
    toast('Open the AI planner with these stops to create an editable draft.', { type: 'info' });
    navigate(`/planner?destination=${encodeURIComponent(data.stops[1]?.id || data.stops[0]?.id)}&days=${Math.max(3, data.legs.length + 2)}&origin=${encodeURIComponent(data.stops[0]?.id || '')}`);
  });
  host.querySelector('#break-share')?.addEventListener('click', async () => {
    const text = `${data.stops.map((stop) => stop.name).join(' → ')} · ${formatDate(data.startDate, 'D MMM YYYY')} · ${inr(data.totalFare)} est. via TripWeaver`;
    try {
      if (navigator.share) await navigator.share({ title: 'TripWeaver journey chain', text, url: location.href });
      else { await navigator.clipboard.writeText(`${text} — ${location.href}`); toast('Chain copied to clipboard.', { type: 'success' }); }
    } catch { /* cancelled */ }
  });
}

/* ------------------------------------------------------------------ */
/* Road trip                                                           */
/* ------------------------------------------------------------------ */

export const roadTripPage = {
  title: 'Road trip cost planner — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Road trips',
        title: 'Know what the road will cost before you turn the key.',
        lede: 'Live OSRM road routing, editable fuel and toll assumptions, suggested driving days and rest breaks. Every rupee is labelled ESTIMATED because fuel and tolls change.',
        actions: `<a class="btn btn-ghost" href="#/routes">${icon('route')}Compare public transport</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="split" style="grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);align-items:start">
            <form id="road-form" class="card card-pad">
              <h3>Route assumptions</h3>
              <div class="form-grid mt-2">
                <div class="field"><label for="road-origin">From</label><select class="select" id="road-origin" name="origin" disabled><option value="">Loading cities…</option></select></div>
                <div class="field"><label for="road-destination">To</label><select class="select" id="road-destination" name="destination" disabled><option value="">Loading cities…</option></select></div>
                <div class="field"><label for="road-mileage">Mileage (km/l)</label><input class="input" id="road-mileage" name="mileage" type="number" min="2" max="40" step="0.5" value="14"></div>
                <div class="field"><label for="road-fuel">Fuel price (₹/l)</label><input class="input" id="road-fuel" name="fuelPrice" type="number" min="20" max="300" step="0.5" value="106"></div>
                <div class="field"><label for="road-toll">Toll (₹/km)</label><input class="input" id="road-toll" name="tollPerKm" type="number" min="0" max="20" step="0.05" value="1.15"></div>
                <div class="field"><label for="road-stay">Nightly stay budget (₹)</label><input class="input" id="road-stay" name="nightlyStay" type="number" min="0" max="100000" step="100" value="3500"></div>
                <div class="field"><label for="road-extra-nights">Extra nights</label><input class="input" id="road-extra-nights" name="extraNights" type="number" min="0" max="20" value="1"></div>
              </div>
              <div class="form-error" id="road-error" role="alert"></div>
              <button class="btn btn-primary mt-2" type="submit" disabled>${icon('calculator')}Estimate the trip</button>
              <p class="tiny muted mt-2">No live fuel or toll pricing is used. Parking is a small per-kilometre allowance; food and entry fees are not included.</p>
            </form>
            <div class="stack">
              <div class="note-panel">
                <h4>Why a road-trip number can mislead</h4>
                <p>Mountain roads take longer than distance suggests. Fuel prices vary by state, tolls depend on the vehicle class, and hill stays cost more in season. The result here is a working budget, not a quote.</p>
              </div>
              <div class="card card-pad">
                <h3>Driving-day guide</h3>
                <div class="prose small mt-2"><p>We split anything over nine hours into multiple driving days and add an overnight allowance. On Himalayan routes, treat nine hours as an absolute maximum — six is kinder.</p></div>
              </div>
            </div>
          </div>
          <div id="road-results" class="mt-4"></div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const form = root.querySelector('#road-form');
    const results = root.querySelector('#road-results');
    const errorHost = root.querySelector('#road-error');
    const originSelect = form.querySelector('#road-origin');
    const destinationSelect = form.querySelector('#road-destination');
    const submitButton = form.querySelector('button[type="submit"]');

    /* A fresh mount should always start from known, valid assumptions. Browser
     * form restoration or a failed city fetch must not leave stale/empty values. */
    const defaults = {
      '#road-mileage': '14',
      '#road-fuel': '106',
      '#road-toll': '1.15',
      '#road-stay': '3500',
      '#road-extra-nights': '1'
    };
    for (const [selector, value] of Object.entries(defaults)) {
      const input = form.querySelector(selector);
      if (input) input.value = value;
    }

    const setCitiesReady = (ready) => {
      originSelect.disabled = !ready;
      destinationSelect.disabled = !ready;
      submitButton.disabled = !ready;
    };

    const loadCities = async () => {
      setCitiesReady(false);
      errorHost.textContent = '';
      originSelect.innerHTML = '<option value="">Loading cities…</option>';
      destinationSelect.innerHTML = '<option value="">Loading cities…</option>';
      try {
        const data = await api.get('/routes/cities', { auth: false });
        const cities = data.items || [];
        if (cities.length < 2) throw new Error('The city list is unavailable right now. Please retry.');
        const options = cities
          .map((city) => `<option value="${escapeHtml(city.id)}">${escapeHtml(city.name)} · ${escapeHtml(titleCase(city.stateId))}</option>`)
          .join('');
        originSelect.innerHTML = options;
        destinationSelect.innerHTML = options;
        originSelect.value = cities.some((city) => city.id === 'delhi') ? 'delhi' : cities[0].id;
        destinationSelect.value = cities.some((city) => city.id === 'jaisalmer')
          ? 'jaisalmer'
          : (cities.find((city) => city.id !== originSelect.value)?.id || '');
        setCitiesReady(true);
      } catch (error) {
        originSelect.innerHTML = '<option value="">Cities unavailable</option>';
        destinationSelect.innerHTML = '<option value="">Cities unavailable</option>';
        errorHost.innerHTML = `${escapeHtml(error.message)} <button type="button" class="btn-link" id="road-cities-retry">Retry</button>`;
        errorHost.querySelector('#road-cities-retry')?.addEventListener('click', loadCities);
      }
    };

    await loadCities();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      errorHost.textContent = '';
      if (originSelect.disabled || !originSelect.value || !destinationSelect.value) {
        errorHost.textContent = 'Load the city list first, then try again.';
        return;
      }
      if (originSelect.value === destinationSelect.value) {
        errorHost.textContent = 'Choose two different cities.';
        return;
      }
      const mileage = Number(form.querySelector('#road-mileage').value);
      if (!Number.isFinite(mileage) || mileage <= 0) {
        errorHost.textContent = 'Enter a mileage greater than 0 km/l.';
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      setButtonLoading(button, true);
      results.innerHTML = inlineLoader('Asking OSRM for a road route…');
      try {
        const data = await api.post('/routes/road-trip', {
          origin: originSelect.value,
          destination: destinationSelect.value,
          assumptions: {
            mileage,
            fuelPrice: Number(form.querySelector('[name="fuelPrice"]').value),
            tollPerKm: Number(form.querySelector('#road-toll').value),
            nightlyStay: Number(form.querySelector('[name="nightlyStay"]').value)
          },
          extraNights: Number(form.querySelector('#road-extra-nights').value) || 0
        }, { auth: false, timeout: 30000 });
        renderRoadTrip(data, results);
      } catch (error) {
        results.innerHTML = errorState(error, { retryId: 'road-retry' });
        results.querySelector('#road-retry')?.addEventListener('click', () => form.requestSubmit());
      } finally {
        setButtonLoading(button, false);
      }
    });
  }
};

function renderRoadTrip(data, host) {
  const costs = data.costs || {};
  const routing = data.routing || {};
  host.innerHTML = `
    <div class="between" style="align-items:flex-start;flex-wrap:wrap">
      <div>
        <span class="eyebrow">Route estimate</span>
        <h2 class="mt-1">${escapeHtml(data.from.name)} → ${escapeHtml(data.to.name)}</h2>
        <p class="small muted mt-1">${Number(routing.distanceKm || 0).toLocaleString('en-IN')} km · ${minutesLabel(routing.durationMin)} driving · ${costs.drivingDays} driving ${costs.drivingDays === 1 ? 'day' : 'days'} · ${costs.nights} nights</p>
      </div>
      <div class="result-summary" style="margin:0">
        <div class="result-chip"><span>Total estimate</span><strong>${inr(costs.total)}</strong></div>
        <div class="result-chip"><span>Data</span><strong>${statusBadge(data.dataStatus, data.dataStatus === 'LIVE_VERIFIED' ? 'Live road routing' : 'Estimated routing')}</strong></div>
      </div>
    </div>
    <div class="route-layout mt-3">
      <div class="stack">
        <div class="card card-pad">
          <h3>Where the money goes</h3>
          <div class="budget-bars mt-2">
            ${[
              ['Fuel', costs.fuel, 'var(--teal)'],
              ['Tolls', costs.tolls, 'var(--orange)'],
              ['Stay', costs.stay, 'var(--gold)'],
              ['Parking allowance', costs.parking, '#6b8f9a']
            ].map(([label, value, color]) => {
              const percent = costs.total ? Math.round((value / costs.total) * 100) : 0;
              return `<div class="budget-bar"><div class="labels"><span>${label}</span><span><strong>${inr(value)}</strong> · ${percent}%</span></div><div class="bar"><div class="fill" style="width:${percent}%;background:${color}"></div></div></div>`;
            }).join('')}
          </div>
          <div class="summary-grid mt-3">
            <div class="summary-tile"><span class="label">Fuel price used</span><div class="value sm">${inr(costs.assumptions?.fuelPricePerLitre)}/l</div></div>
            <div class="summary-tile"><span class="label">Mileage used</span><div class="value sm">${costs.assumptions?.mileageKmPerLitre} km/l</div></div>
            <div class="summary-tile"><span class="label">Toll rate</span><div class="value sm">${inr(costs.assumptions?.tollPerKm)}/km</div></div>
            <div class="summary-tile"><span class="label">Stay per night</span><div class="value sm">${inr(costs.assumptions?.nightlyStay)}</div></div>
          </div>
          <div class="data-note mt-2">${icon('info')} ${escapeHtml(costs.note || '')}</div>
        </div>
        <div class="card card-pad">
          <h3>Driving plan</h3>
          <div class="timeline mt-2">
            <div class="timeline-item"><h4>Start · ${escapeHtml(data.from.name)}</h4><p>Leave early. Check tyre pressure, fuel and hill-road conditions before setting out.</p></div>
            ${(data.schedule?.recommendedBreaks || []).map((rest, index) => `<div class="timeline-item ${index % 2 ? 'orange' : ''}"><h4>Break around ${minutesLabel(rest.afterMinutes)} in</h4><p>${escapeHtml(rest.note)}</p></div>`).join('')}
            ${data.schedule?.suggestedNightStop ? `<div class="timeline-item"><h4>Suggested overnight near ${escapeHtml(data.schedule.suggestedNightStop.name)}</h4><p>${escapeHtml(data.schedule.suggestedNightStop.note)} · ${data.schedule.suggestedNightStop.distanceFromMidpointKm} km from the route midpoint.</p></div>` : ''}
            <div class="timeline-item"><h4>Arrive · ${escapeHtml(data.to.name)}</h4><p>${minutesLabel(routing.durationMin)} of driving excluding breaks and overnight stops.</p></div>
          </div>
        </div>
      </div>
      <aside class="sticky">
        <div class="map-panel">
          <div class="map map-tall" id="road-map" aria-label="Road route map"></div>
          <div class="map-chip-row"><span class="map-chip">${icon('map')} ${data.dataStatus === 'LIVE_VERIFIED' ? 'OSRM road geometry' : 'Estimated straight route'}</span></div>
        </div>
        <div class="data-note mt-2">${icon('info')} ${escapeHtml(data.mapNote || '')}</div>
        <div class="data-note warn mt-2">${icon('alert-triangle')} ${escapeHtml(costs.note || '')}</div>
      </aside>
    </div>
  `;
  if (window.L) {
    const mapEl = host.querySelector('#road-map');
    const map = createMap(mapEl, { center: [data.from.lat, data.from.lng], zoom: 5, scrollWheelZoom: false });
    if (map && routing.geometry?.length) drawRoadGeometry(map, routing.geometry, { fit: true });
    else if (map) fitPoints(map, [[data.from.lat, data.from.lng], [data.to.lat, data.to.lng]], { maxZoom: 7 });
    else mapFallbackText(mapEl);
  } else {
    mapFallbackText(host.querySelector('#road-map'));
  }
}

register('/routes', routesPage);
register('/road-trip', roadTripPage);
