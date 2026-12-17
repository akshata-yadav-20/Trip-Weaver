import { requireSession } from '../api.js';
import {
  changesLabel,
  fetchDriveGeometry,
  formatDuration,
  formatFareRange,
  loadLocalPlaces,
  modeLabel,
  planRoute,
  searchPlaces
} from '../route-planner.js';
import { platformFor } from '../transport-platforms.js';
import {
  append,
  clearFieldErrors,
  el,
  formatDate,
  setButtonLoading,
  setFieldError
} from '../ui.js';

const state = {
  from: null,
  to: null,
  plan: null,
  selectedId: null,
  map: null,
  layers: null,
  mapToken: 0
};

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function redirectToLogin() {
  const next = `${window.location.pathname}${window.location.search}`;
  window.location.replace(`/login?next=${encodeURIComponent(next)}`);
}

function hideResults() {
  const results = document.getElementById('route-results');
  if (results) results.hidden = true;
  state.plan = null;
  state.selectedId = null;
}

function clearErrorOnInput(form) {
  const clear = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLSelectElement)) return;
    const error = form.querySelector(`[data-error-for="${target.name}"]`);
    if (error) error.textContent = '';
    target.removeAttribute('aria-invalid');
  };
  form.addEventListener('input', clear);
  form.addEventListener('change', clear);
}

/* ------------------------------------------------------------------ */
/* Place autocomplete                                                  */
/* ------------------------------------------------------------------ */

const POPULAR_PLACE_NAMES = [
  'Delhi',
  'Mumbai',
  'Bengaluru',
  'Chennai',
  'Kolkata',
  'Hyderabad',
  'Jaipur',
  'Varanasi',
  'Kochi',
  'Guwahati'
];

function normalizeLocalPlace(place) {
  return {
    id: `local:${place.name}:${place.state}`,
    name: place.name,
    label: place.state ? `${place.name}, ${place.state}` : place.name,
    state: place.state,
    district: '',
    country: 'India',
    type: 'place',
    lat: place.lat,
    lon: place.lon
  };
}

function mergePlaces(local, remote, limit = 10) {
  const merged = [];
  const seen = new Set();
  for (const place of [...local, ...remote]) {
    const key = `${place.name.toLowerCase()}|${(place.state || place.district || '').toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(place);
    if (merged.length >= limit) break;
  }
  return merged;
}

function setupPlaceField({ form, input, list, field }) {
  let items = [];
  let active = -1;
  let controller = null;
  let timer = null;
  let queryToken = 0;
  let currentQuery = '';
  let localIndex = null;
  let localMatches = [];
  let remoteMatches = [];

  const optionId = (index) => `${list.id}-option-${index}`;

  function close() {
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    items = [];
    active = -1;
  }

  function setActive(index) {
    active = index;
    [...list.children].forEach((child, childIndex) => {
      if (child.getAttribute('role') !== 'option') return;
      const selected = childIndex === index;
      child.classList.toggle('is-active', selected);
      child.setAttribute('aria-selected', String(selected));
    });
    const current = index >= 0 ? list.children[index] : null;
    if (current) {
      input.setAttribute('aria-activedescendant', optionId(index));
      current.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function choose(place) {
    state[field] = place;
    input.value = place.label;
    const error = form.querySelector(`[data-error-for="${field}"]`);
    if (error) error.textContent = '';
    input.removeAttribute('aria-invalid');
    close();
  }

  function showStatus(message, isError = false) {
    list.replaceChildren(
      el('li', `combo-status${isError ? ' combo-status-error' : ''}`, message)
    );
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    items = [];
    active = -1;
  }

  function render(places) {
    items = places;
    active = -1;
    list.replaceChildren();
    if (!places.length) {
      showStatus('No places found. Try another spelling.');
      return;
    }
    places.forEach((place, index) => {
      const region = [place.state, place.district]
        .filter(Boolean)
        .filter((value, position, all) => all.indexOf(value) === position)
        .join(' · ');
      const item = el('li', 'combo-option');
      item.id = optionId(index);
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', 'false');
      append(
        item,
        el('span', 'combo-option-name', place.name),
        el('span', 'combo-option-region', region || 'India')
      );
      item.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        choose(place);
      });
      list.append(item);
    });
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function rerender() {
    render(mergePlaces(localMatches, remoteMatches));
  }

  async function ensureIndex() {
    if (!localIndex) localIndex = await loadLocalPlaces();
    return localIndex;
  }

  function filterLocal(query) {
    if (!localIndex) return [];
    const needle = query.toLowerCase();
    const starts = [];
    const contains = [];
    for (const place of localIndex) {
      const name = place.name.toLowerCase();
      const haystack = `${name} ${place.state.toLowerCase()}`;
      if (!haystack.includes(needle)) continue;
      (name.startsWith(needle) ? starts : contains).push(place);
    }
    return [...starts, ...contains].slice(0, 8).map(normalizeLocalPlace);
  }

  function popularPlaces() {
    if (!localIndex) return [];
    return POPULAR_PLACE_NAMES.map((name) =>
      localIndex.find((place) => place.name.toLowerCase() === name.toLowerCase())
    )
      .filter(Boolean)
      .map(normalizeLocalPlace);
  }

  async function refreshLocal(query) {
    await ensureIndex();
    if (currentQuery !== query) return;
    localMatches = filterLocal(query);
    if (localMatches.length || remoteMatches.length) {
      rerender();
    } else {
      showStatus('Searching places…');
    }
  }

  async function load(query) {
    controller?.abort();
    controller = new AbortController();
    const token = (queryToken += 1);
    try {
      const places = await searchPlaces(query, controller.signal);
      if (token !== queryToken || currentQuery !== query) return;
      remoteMatches = places;
      rerender();
    } catch (error) {
      if (error.name === 'AbortError' || token !== queryToken) return;
      if (error.status === 401) {
        redirectToLogin();
        return;
      }
      if (!localMatches.length) {
        showStatus(error.message || 'Could not search places. Please try again.', true);
      }
    }
  }

  async function showInitialOptions() {
    if (input.value.trim()) return;
    await ensureIndex();
    if (input.value.trim() || document.activeElement !== input) return;
    currentQuery = '';
    localMatches = [];
    remoteMatches = [];
    render(popularPlaces());
  }

  input.addEventListener('input', () => {
    state[field] = null;
    hideResults();
    window.clearTimeout(timer);
    const query = input.value.trim();
    currentQuery = query;
    localMatches = [];
    remoteMatches = [];
    controller?.abort();
    if (!query) {
      showInitialOptions();
      return;
    }
    if (query.length < 2) {
      close();
      return;
    }
    refreshLocal(query);
    timer = window.setTimeout(() => load(query), 320);
  });

  input.addEventListener('keydown', (event) => {
    if (list.hidden) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(Math.min(items.length - 1, active + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(Math.max(0, active - 1));
    } else if (event.key === 'Enter') {
      if (active >= 0 && items[active]) {
        event.preventDefault();
        choose(items[active]);
      }
    } else if (event.key === 'Escape') {
      close();
    }
  });

  input.addEventListener('blur', () => {
    window.setTimeout(close, 150);
  });

  input.addEventListener('focus', () => {
    if (input.value.trim()) {
      if (items.length) {
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    showInitialOptions();
  });
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

function validateSearch(form) {
  let valid = true;
  const date = form.elements.namedItem('date').value;
  const travellers = Number(form.elements.namedItem('travellers').value);

  if (!state.from) {
    setFieldError(form, 'from', 'Choose a place from the suggestions.');
    valid = false;
  }
  if (!state.to) {
    setFieldError(form, 'to', 'Choose a place from the suggestions.');
    valid = false;
  }
  if (state.from && state.to) {
    const same =
      state.from.lat.toFixed(3) === state.to.lat.toFixed(3) &&
      state.from.lon.toFixed(3) === state.to.lon.toFixed(3);
    if (same) {
      setFieldError(form, 'to', 'From and to must be different places.');
      valid = false;
    }
  }
  if (!date) {
    setFieldError(form, 'date', 'Choose a travel date.');
    valid = false;
  } else if (date < todayIso()) {
    setFieldError(form, 'date', 'The travel date cannot be in the past.');
    valid = false;
  }
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 12) {
    setFieldError(form, 'travellers', 'Enter between 1 and 12 travellers.');
    valid = false;
  }

  return valid;
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

function estimatedValue(text, className = '') {
  const wrap = el('span', `est-value ${className}`.trim());
  append(wrap, el('span', 'est-tag', 'Estimated'), el('span', 'est-text', text));
  return wrap;
}

function categorySlug(category) {
  return String(category).toLowerCase().replace(/\s+/g, '-');
}

function createBadges(option, tag = 'div') {
  const badges = el(tag, 'route-badges');
  for (const category of option.categories) {
    badges.append(el('span', `route-badge route-badge-${categorySlug(category)}`, category));
  }
  return badges;
}

function supportPill(option, tag = 'span') {
  return el(tag, `route-support route-support-${option.support}`, option.supportLabel);
}

function createOption(option, index) {
  const button = el('button', 'route-option');
  button.type = 'button';
  button.dataset.routeId = option.id;
  button.setAttribute('aria-pressed', 'false');
  const categoryText = option.categories.length
    ? ` Categories: ${option.categories.join(', ')}.`
    : '';
  button.setAttribute(
    'aria-label',
    `Option ${index + 1}: ${option.title}. Estimated ${formatDuration(option.metrics.totalMinutes)}, ` +
      `estimated ${formatFareRange(option.metrics.fareLow, option.metrics.fareHigh)}, ` +
      `${changesLabel(option.metrics.changes)}.${categoryText} View route details.`
  );

  const top = el('span', 'route-option-top');
  append(
    top,
    el('span', 'route-option-index', `Option ${index + 1}`),
    estimatedValue(formatDuration(option.metrics.totalMinutes), 'route-option-time')
  );

  const metrics = el('span', 'route-option-metrics');
  append(
    metrics,
    el('span', '', `Estimated ${formatFareRange(option.metrics.fareLow, option.metrics.fareHigh)}`),
    el('span', '', changesLabel(option.metrics.changes)),
    el('span', '', `Estimated ${formatDuration(option.metrics.waitingMinutes)} buffers`)
  );

  append(
    button,
    top,
    el('span', 'route-option-label', option.title),
    createBadges(option, 'span'),
    metrics,
    supportPill(option)
  );
  button.addEventListener('click', () => selectOption(option.id));
  return button;
}

function renderStops(stops) {
  const list = el('ol', 'route-stops');
  list.setAttribute('aria-label', 'Route stops');
  for (const stop of stops) {
    const item = el('li', 'route-stop');
    append(item, el('span', 'route-stop-dot'), el('span', 'route-stop-label', stop.name));
    list.append(item);
  }
  return list;
}

function renderBreak(routeBreak) {
  const box = el('div', `route-break${routeBreak.overnight ? ' route-break-overnight' : ''}`);
  const transfer =
    routeBreak.nextPlace && routeBreak.nextPlace !== routeBreak.place
      ? ` · transfer to ${routeBreak.nextPlace}`
      : '';
  append(
    box,
    el('strong', 'route-break-title', routeBreak.overnight ? 'Overnight break' : 'Transfer buffer'),
    el(
      'span',
      'route-break-detail',
      `Estimated ${formatDuration(routeBreak.waitMinutes)} in ${routeBreak.place}${transfer}`
    )
  );

  if (routeBreak.overnight) {
    const stay = el('a', 'route-break-stay', 'Find a stay here');
    stay.href = '/find-stays';
    stay.target = '_blank';
    stay.rel = 'noopener';
    box.append(stay);
  }
  return box;
}

function renderLeg(leg, routeBreak) {
  const item = el('li', 'route-leg-item');
  const card = el('article', 'route-leg');

  const head = el('div', 'route-leg-head');
  append(
    head,
    el('span', `route-mode route-mode-${leg.mode}`, modeLabel(leg.mode)),
    el('span', 'route-leg-provider', leg.farePerVehicle ? 'per vehicle' : 'per person')
  );

  const times = el('div', 'route-leg-times');
  const start = el('div', 'route-leg-point');
  append(start, el('strong', '', leg.from.name), el('span', '', 'Depart'));
  const arrow = el('span', 'route-leg-arrow', '→');
  arrow.setAttribute('aria-hidden', 'true');
  const end = el('div', 'route-leg-point route-leg-point-end');
  append(end, el('strong', '', leg.to.name), el('span', '', 'Arrive'));
  append(times, start, arrow, end);

  const meta = el('div', 'route-leg-meta');
  append(
    meta,
    el('span', '', `Estimated ${formatDuration(leg.durationMinutes)}`),
    el(
      'span',
      '',
      `Estimated ${formatFareRange(leg.fareLow, leg.fareHigh)} ${leg.farePerVehicle ? 'per vehicle' : 'per person'}`
    ),
    el('span', '', `${leg.distanceKm} km`)
  );

  append(card, head, times, meta);
  if (leg.detail) card.append(el('p', 'route-leg-detail', leg.detail));

  const platform = platformFor(leg.mode);
  if (platform) {
    const row = el('div', 'route-leg-book-row');
    const book = el('a', 'btn btn-ghost btn-sm route-leg-book', 'Check and book');
    book.href = platform.url;
    book.target = '_blank';
    book.rel = 'noopener noreferrer';
    book.setAttribute(
      'aria-label',
      `Check and book ${modeLabel(leg.mode).toLowerCase()} on ${platform.name} (opens in a new tab)`
    );
    append(row, el('span', 'route-leg-book-note', `Opens ${platform.name}`), book);
    card.append(row);
  }

  append(item, card);
  if (routeBreak) item.append(renderBreak(routeBreak));
  return item;
}

function renderDetail(option) {
  const content = document.getElementById('route-detail-content');
  const title = el('h2', 'route-detail-title', option.title);
  const head = el('div', 'route-detail-head');
  append(head, el('p', 'mini-label', 'Selected route'), title, createBadges(option));

  const metrics = el('div', 'route-detail-metrics');
  append(
    metrics,
    el('span', 'route-metric', `Estimated ${formatDuration(option.metrics.totalMinutes)}`),
    el(
      'span',
      'route-metric',
      `Estimated ${formatFareRange(option.metrics.fareLow, option.metrics.fareHigh)} total`
    ),
    el('span', 'route-metric', changesLabel(option.metrics.changes)),
    el('span', 'route-metric', `Estimated ${formatDuration(option.metrics.waitingMinutes)} buffers`)
  );

  const legs = el('ol', 'route-legs');
  option.legs.forEach((leg, index) => {
    const routeBreak = option.breaks.find((entry) => entry.afterLegIndex === index);
    legs.append(renderLeg(leg, routeBreak));
  });

  const note = el(
    'p',
    'route-detail-note',
    'Per-person fares are multiplied by the traveller count in the totals; cab fares are per vehicle. Transfer buffers include time to reach the station or airport and to board.'
  );

  content.replaceChildren(
    head,
    metrics,
    supportPill(option, 'p'),
    renderStops(option.stops),
    legs,
    note
  );
}

/* ------------------------------------------------------------------ */
/* Map                                                                 */
/* ------------------------------------------------------------------ */

function ensureMap() {
  const Leaflet = window.L;
  if (!Leaflet) return null;
  if (state.map) return state.map;
  const container = document.getElementById('route-map');
  if (!container) return null;
  state.map = Leaflet.map(container, { scrollWheelZoom: false });
  Leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(state.map);
  state.layers = Leaflet.layerGroup().addTo(state.map);
  return state.map;
}

async function drawMap(option) {
  const card = document.getElementById('route-map-card');
  if (!window.L) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  const map = ensureMap();
  if (!map) return;

  const Leaflet = window.L;
  const token = (state.mapToken += 1);
  state.layers.clearLayers();
  const bounds = [];

  option.stops.forEach((stop, index) => {
    const isEnd = index === 0 || index === option.stops.length - 1;
    Leaflet.circleMarker([stop.lat, stop.lon], {
      radius: isEnd ? 7 : 5,
      weight: 2,
      color: '#1f5c47',
      fillColor: isEnd ? '#1f5c47' : '#f0b429',
      fillOpacity: 1
    })
      .bindPopup(stop.name)
      .addTo(state.layers);
    bounds.push([stop.lat, stop.lon]);
  });

  for (const leg of option.legs) {
    if (leg.mode === 'cab') {
      let geometry = null;
      try {
        const route = await fetchDriveGeometry(leg.from, leg.to);
        geometry = route?.geometry || null;
      } catch {
        geometry = null;
      }
      if (token !== state.mapToken) return;
      if (geometry?.length) {
        Leaflet.polyline(geometry, { color: '#1f5c47', weight: 4, opacity: 0.9 }).addTo(
          state.layers
        );
        bounds.push(...geometry);
        continue;
      }
      Leaflet.polyline(
        [
          [leg.from.lat, leg.from.lon],
          [leg.to.lat, leg.to.lon]
        ],
        { color: '#1f5c47', weight: 4, dashArray: '6 8' }
      ).addTo(state.layers);
    } else {
      const style =
        leg.mode === 'flight'
          ? { color: '#28536b', weight: 3, dashArray: '2 8' }
          : leg.mode === 'train'
            ? { color: '#7a5314', weight: 3, dashArray: '10 6' }
            : { color: '#b4552d', weight: 3, dashArray: '6 6' };
      Leaflet.polyline(
        [
          [leg.from.lat, leg.from.lon],
          [leg.to.lat, leg.to.lon]
        ],
        style
      ).addTo(state.layers);
    }
    bounds.push([leg.from.lat, leg.from.lon], [leg.to.lat, leg.to.lon]);
  }

  if (bounds.length) {
    map.fitBounds(Leaflet.latLngBounds(bounds), { padding: [24, 24], maxZoom: 13 });
  }
  map.invalidateSize();
}

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

function selectOption(optionId) {
  state.selectedId = optionId;
  for (const button of document.querySelectorAll('.route-option')) {
    const selected = button.dataset.routeId === optionId;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  const option = state.plan?.options.find((item) => item.id === optionId);
  if (!option) return;
  renderDetail(option);
  drawMap(option);
}

function renderResults(plan) {
  const results = document.getElementById('route-results');
  const summary = document.getElementById('route-summary');
  const options = document.getElementById('route-options');
  const detail = document.getElementById('route-detail-content');
  const mapCard = document.getElementById('route-map-card');

  results.hidden = false;
  state.plan = plan;
  summary.textContent =
    `${plan.from.label} → ${plan.to.label} · ${formatDate(plan.date)} · ` +
    `${plan.travellers} ${plan.travellers === 1 ? 'traveller' : 'travellers'}`;

  if (!plan.options.length) {
    options.replaceChildren(el('p', 'route-empty', plan.reason || 'No route found.'));
    detail.replaceChildren(
      el('p', 'route-empty', 'Try different places, or a date further ahead.')
    );
    mapCard.hidden = true;
    results.scrollIntoView({ block: 'start' });
    return;
  }

  options.replaceChildren(...plan.options.map(createOption));
  selectOption(plan.options[0].id);
  results.scrollIntoView({ block: 'start' });
}

/* ------------------------------------------------------------------ */
/* Init                                                                */
/* ------------------------------------------------------------------ */

export async function init() {
  const form = document.getElementById('route-form');
  if (!form) return;

  const alert = form.querySelector('[data-form-alert]');
  try {
    const user = await requireSession();
    if (!user) return;
  } catch (error) {
    if (alert) {
      alert.hidden = false;
      alert.textContent = error.message || 'Could not check your session. Please refresh.';
    }
    return;
  }

  const date = document.getElementById('route-date');
  const submit = document.getElementById('route-submit');
  date.min = todayIso();

  setupPlaceField({
    form,
    input: document.getElementById('route-from'),
    list: document.getElementById('route-from-list'),
    field: 'from'
  });
  setupPlaceField({
    form,
    input: document.getElementById('route-to'),
    list: document.getElementById('route-to-list'),
    field: 'to'
  });

  clearErrorOnInput(form);

  for (const control of [date, form.elements.namedItem('travellers')]) {
    control.addEventListener('change', hideResults);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFieldErrors(form);
    if (alert) alert.hidden = true;
    if (!validateSearch(form)) return;

    const travellers = Number(form.elements.namedItem('travellers').value);
    setButtonLoading(submit, true, 'Finding routes…');
    try {
      const plan = await planRoute({
        from: state.from,
        to: state.to,
        date: form.elements.namedItem('date').value,
        travellers
      });
      renderResults(plan);
    } catch (error) {
      if (error.status === 401) {
        redirectToLogin();
        return;
      }
      if (alert) {
        alert.hidden = false;
        alert.textContent = error.message || 'Could not find routes. Please try again.';
      }
    } finally {
      setButtonLoading(submit, false);
    }
  });
}
