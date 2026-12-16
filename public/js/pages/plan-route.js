import { requireSession } from '../api.js';
import {
  buildRankedRoutes,
  getDestinationsForOrigin,
  getLegFare,
  getOrigins,
  getRouteStops,
  getRoutes
} from '../route-planner.js';
import {
  append,
  clearFieldErrors,
  el,
  formatDate,
  setButtonLoading,
  setFieldError
} from '../ui.js';

const state = {
  search: null,
  routes: [],
  selectedId: null
};

function todayIso() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (!hours) return `${mins}m`;
  if (!mins) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

function formatFare(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

function formatMoment(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date);
  const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(date);
  return `${day}, ${time}`;
}

function modeLabel(mode) {
  return String(mode || '').charAt(0).toUpperCase() + String(mode || '').slice(1);
}

function categorySlug(category) {
  return category.toLowerCase().replace(/\s+/g, '-');
}

function createBadges(route, tag = 'div') {
  const badges = el(tag, 'route-badges');
  for (const category of route.categories) {
    badges.append(el('span', `route-badge route-badge-${categorySlug(category)}`, category));
  }
  return badges;
}

function changesLabel(changes) {
  if (changes === 0) return 'Direct';
  return `${changes} ${changes === 1 ? 'change' : 'changes'}`;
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

function populateOrigins(select) {
  const placeholder = new Option('Choose a city', '');
  const options = getOrigins().map((origin) => new Option(origin, origin));
  select.replaceChildren(placeholder, ...options);
}

function populateDestinations(select, origin) {
  const placeholder = new Option(origin ? 'Choose a destination' : 'Choose a city first', '');
  const options = origin
    ? getDestinationsForOrigin(origin).map((destination) => new Option(destination, destination))
    : [];
  select.replaceChildren(placeholder, ...options);
  select.disabled = !origin;
}

function readSearch(form) {
  return {
    from: form.elements.namedItem('from').value,
    to: form.elements.namedItem('to').value,
    date: form.elements.namedItem('date').value,
    travellers: Number(form.elements.namedItem('travellers').value)
  };
}

function validateSearch(form, search) {
  let valid = true;
  const today = todayIso();

  if (!search.from) {
    setFieldError(form, 'from', 'Choose a starting city.');
    valid = false;
  }
  if (!search.to) {
    setFieldError(form, 'to', 'Choose a destination.');
    valid = false;
  }
  if (search.from && search.to && search.from === search.to) {
    setFieldError(form, 'to', 'From and to must be different.');
    valid = false;
  }
  if (!search.date) {
    setFieldError(form, 'date', 'Choose a travel date.');
    valid = false;
  } else if (search.date < today) {
    setFieldError(form, 'date', 'The travel date cannot be in the past.');
    valid = false;
  }
  if (!Number.isInteger(search.travellers) || search.travellers < 1) {
    setFieldError(form, 'travellers', 'Enter at least 1 traveller.');
    valid = false;
  }

  return valid;
}

function renderStops(route) {
  const stops = getRouteStops(route);
  const list = el('ol', 'route-stops');
  list.setAttribute('aria-label', 'Route stops');
  for (const stop of stops) {
    const item = el('li', 'route-stop');
    append(item, el('span', 'route-stop-dot'), el('span', 'route-stop-label', stop));
    list.append(item);
  }
  return list;
}

function renderBreak(routeBreak) {
  const box = el('div', `route-break${routeBreak.overnight ? ' route-break-overnight' : ''}`);
  const heading = el(
    'strong',
    'route-break-title',
    routeBreak.overnight ? 'Overnight break' : 'Waiting time'
  );
  const transfer =
    routeBreak.nextPlace && routeBreak.nextPlace !== routeBreak.place
      ? ` · transfer to ${routeBreak.nextPlace}`
      : '';
  append(
    box,
    heading,
    el('span', 'route-break-detail', `${formatDuration(routeBreak.waitMinutes)} in ${routeBreak.place}${transfer}`)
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

function renderLeg(leg, travellers, routeBreak) {
  const item = el('li', 'route-leg-item');
  const card = el('article', 'route-leg');

  const head = el('div', 'route-leg-head');
  const mode = el('span', `route-mode route-mode-${leg.mode}`, modeLabel(leg.mode));
  append(head, mode, el('span', 'route-leg-provider', leg.provider));

  const times = el('div', 'route-leg-times');
  const start = el('div', 'route-leg-point');
  append(start, el('strong', '', leg.start.place), el('span', '', formatMoment(leg.start.at)));
  const arrow = el('span', 'route-leg-arrow', '→');
  arrow.setAttribute('aria-hidden', 'true');
  const end = el('div', 'route-leg-point route-leg-point-end');
  append(end, el('strong', '', leg.end.place), el('span', '', formatMoment(leg.end.at)));
  append(times, start, arrow, end);

  const fare = getLegFare(leg, travellers);
  const fareNote =
    leg.fareType === 'per-person'
      ? travellers > 1
        ? `${formatFare(leg.fare)} per person × ${travellers}`
        : 'per person'
      : 'vehicle fare';

  const meta = el('div', 'route-leg-meta');
  append(
    meta,
    el('span', '', formatDuration(leg.duration)),
    el('span', '', formatFare(fare)),
    el('span', '', fareNote)
  );

  const book = el('a', 'btn btn-ghost btn-sm route-leg-book', 'Book');
  book.href = leg.link;
  book.target = '_blank';
  book.rel = 'noopener noreferrer';
  book.setAttribute('aria-label', `Book ${leg.mode} with ${leg.provider} (opens in a new tab)`);

  append(card, head, times, meta, book);
  append(item, card);
  if (routeBreak) item.append(renderBreak(routeBreak));
  return item;
}

function renderDetail(route, travellers) {
  const detail = document.getElementById('route-detail');
  const title = el('h2', 'route-detail-title', route.label);
  title.id = 'route-detail-title';
  const head = el('div', 'route-detail-head');
  append(head, el('p', 'mini-label', 'Selected route'), title, createBadges(route));

  const metrics = el('div', 'route-detail-metrics');
  append(
    metrics,
    el('span', 'route-metric', `${formatDuration(route.metrics.totalMinutes)} total`),
    el('span', 'route-metric', `${formatFare(route.metrics.totalFare)} for ${travellers} ${travellers === 1 ? 'traveller' : 'travellers'}`),
    el('span', 'route-metric', changesLabel(route.metrics.changes)),
    el('span', 'route-metric', `${formatDuration(route.metrics.waitingMinutes)} waiting`)
  );

  const legs = el('ol', 'route-legs');
  route.legs.forEach((leg, index) => {
    const routeBreak = route.breaks.find((item) => item.afterLegIndex === index);
    legs.append(renderLeg(leg, travellers, routeBreak));
  });

  const note = el(
    'p',
    'route-detail-note',
    'Fares are sample estimates. Per-person fares are multiplied by the traveller count; shared or private cab fares are charged once per vehicle.'
  );

  detail.replaceChildren(head, metrics, renderStops(route), legs, note);
}

function selectRoute(routeId) {
  state.selectedId = routeId;
  for (const button of document.querySelectorAll('.route-option')) {
    const selected = button.dataset.routeId === routeId;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  const route = state.routes.find((item) => item.id === routeId);
  if (route) renderDetail(route, state.search.travellers);
}

function createRouteOption(route, index) {
  const button = el('button', 'route-option');
  button.type = 'button';
  button.dataset.routeId = route.id;
  button.setAttribute('aria-pressed', 'false');
  const categoryText = route.categories.length
    ? ` Categories: ${route.categories.join(', ')}.`
    : '';
  button.setAttribute(
    'aria-label',
    `Option ${index + 1}: ${route.label}. ${formatDuration(route.metrics.totalMinutes)}, ` +
      `${formatFare(route.metrics.totalFare)}, ${changesLabel(route.metrics.changes)}.` +
      `${categoryText} View route details.`
  );

  const top = el('span', 'route-option-top');
  append(top, el('span', 'route-option-index', `Option ${index + 1}`), el('span', 'route-option-time', formatDuration(route.metrics.totalMinutes)));
  append(button, top, el('span', 'route-option-label', route.label), createBadges(route, 'span'));

  const metrics = el('span', 'route-option-metrics');
  append(
    metrics,
    el('span', '', formatFare(route.metrics.totalFare)),
    el('span', '', changesLabel(route.metrics.changes)),
    el('span', '', `${formatDuration(route.metrics.waitingMinutes)} waiting`)
  );
  button.append(metrics);
  button.addEventListener('click', () => selectRoute(route.id));
  return button;
}

function renderResults(search, routes) {
  const results = document.getElementById('route-results');
  const summary = document.getElementById('route-summary');
  const options = document.getElementById('route-options');
  const detail = document.getElementById('route-detail');

  results.hidden = false;
  summary.textContent =
    `${search.from} → ${search.to} · ${formatDate(search.date)} · ` +
    `${search.travellers} ${search.travellers === 1 ? 'traveller' : 'travellers'}`;

  if (!routes.length) {
    options.replaceChildren(el('p', 'route-empty', 'No sample route exists for that city pair.'));
    detail.replaceChildren(el('p', 'route-empty', 'Choose one of the sample city pairs and try again.'));
    results.scrollIntoView({ block: 'start' });
    return;
  }

  state.routes = routes;
  options.replaceChildren(...routes.map(createRouteOption));
  selectRoute(routes[0].id);
  results.scrollIntoView({ block: 'start' });
}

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

  const from = document.getElementById('route-from');
  const to = document.getElementById('route-to');
  const date = document.getElementById('route-date');
  const submit = document.getElementById('route-submit');
  const results = document.getElementById('route-results');

  populateOrigins(from);
  populateDestinations(to, '');
  date.min = todayIso();
  clearErrorOnInput(form);

  from.addEventListener('change', () => {
    populateDestinations(to, from.value);
    results.hidden = true;
  });

  for (const control of [to, date, form.elements.namedItem('travellers')]) {
    control.addEventListener('change', () => {
      results.hidden = true;
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFieldErrors(form);
    if (alert) alert.hidden = true;

    const search = readSearch(form);
    if (!validateSearch(form, search)) return;

    setButtonLoading(submit, true, 'Finding sample routes…');
    try {
      state.search = search;
      const rawRoutes = await getRoutes(search.from, search.to, search.date);
      const ranked = buildRankedRoutes(rawRoutes, search.travellers);
      renderResults(search, ranked);
    } catch (error) {
      if (alert) {
        alert.hidden = false;
        alert.textContent = error.message || 'Could not load sample routes. Please try again.';
      }
    } finally {
      setButtonLoading(submit, false);
    }
  });
}
