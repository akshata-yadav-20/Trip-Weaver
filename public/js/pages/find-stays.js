import { requireSession } from '../api.js';
import { buildStayLinks } from '../stay-platforms.js';
import {
  append,
  clearFieldErrors,
  el,
  formatDate,
  setFieldError
} from '../ui.js';

function localIsoDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function todayIso() {
  return localIsoDate(new Date());
}

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return localIsoDate(date);
}

function isValidDateInput(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return count === 1 ? singular : pluralForm;
}

function clearErrorOnInput(form) {
  form.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const error = form.querySelector(`[data-error-for="${target.name}"]`);
    if (error) error.textContent = '';
    target.removeAttribute('aria-invalid');
  });
}

function readSearch(form) {
  return {
    city: form.elements.namedItem('city').value.trim(),
    checkIn: form.elements.namedItem('checkIn').value,
    checkOut: form.elements.namedItem('checkOut').value,
    adults: Number(form.elements.namedItem('adults').value),
    rooms: Number(form.elements.namedItem('rooms').value)
  };
}

function validateSearch(form, search) {
  let valid = true;
  const today = todayIso();

  if (!search.city) {
    setFieldError(form, 'city', 'Enter a city or town.');
    valid = false;
  } else if (search.city.length > 120) {
    setFieldError(form, 'city', 'Keep the city name under 120 characters.');
    valid = false;
  }

  if (!search.checkIn || !isValidDateInput(search.checkIn)) {
    setFieldError(form, 'checkIn', 'Choose a check-in date.');
    valid = false;
  } else if (search.checkIn < today) {
    setFieldError(form, 'checkIn', 'Check-in cannot be in the past.');
    valid = false;
  }

  if (!search.checkOut || !isValidDateInput(search.checkOut)) {
    setFieldError(form, 'checkOut', 'Choose a check-out date.');
    valid = false;
  } else if (search.checkIn && search.checkOut <= search.checkIn) {
    setFieldError(form, 'checkOut', 'Check-out must be after check-in.');
    valid = false;
  }

  if (!Number.isInteger(search.adults) || search.adults < 1) {
    setFieldError(form, 'adults', 'Enter at least 1 adult.');
    valid = false;
  }

  if (!Number.isInteger(search.rooms) || search.rooms < 1) {
    setFieldError(form, 'rooms', 'Enter at least 1 room.');
    valid = false;
  }

  return valid;
}

function renderResults(search) {
  const results = document.getElementById('stays-results');
  const summary = document.getElementById('stays-summary');
  const grid = document.getElementById('stay-platform-grid');
  const links = buildStayLinks(search);

  results.hidden = false;
  summary.textContent =
    `${search.city} · ${formatDate(search.checkIn)} to ${formatDate(search.checkOut)} · ` +
    `${search.adults} ${plural(search.adults, 'adult')} · ${search.rooms} ${plural(search.rooms, 'room')}`;

  const cards = links.map((platform) => {
    const card = el('article', `stay-platform-card stay-platform-${platform.id}`);
    card.dataset.platform = platform.id;

    const head = el('div', 'stay-platform-head');
    const mark = el('span', 'stay-platform-mark', platform.mark);
    mark.setAttribute('aria-hidden', 'true');
    append(head, mark, el('span', 'stay-platform-tag', 'Official hotels site'));

    const title = el('h3', 'stay-platform-title', platform.name);
    const description = el('p', 'stay-platform-description', platform.description);
    const note = el(
      'p',
      'stay-platform-note',
      platform.acceptsSearch
        ? `Your city, dates and room details will be carried over to ${platform.name}.`
        : platform.guidance
    );
    note.id = `stay-guidance-${platform.id}`;

    const link = el('a', 'btn btn-primary stay-platform-link', 'View stays');
    link.href = platform.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-describedby', note.id);
    link.setAttribute('aria-label', `View stays on ${platform.name} (opens in a new tab)`);

    append(card, head, title, description, note, link);
    return card;
  });

  grid.replaceChildren(...cards);
  results.scrollIntoView({ block: 'start' });
}

export async function init() {
  const form = document.getElementById('stays-form');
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

  const checkIn = form.elements.namedItem('checkIn');
  const checkOut = form.elements.namedItem('checkOut');
  const today = todayIso();
  checkIn.min = today;
  checkOut.min = addDays(today, 1);

  checkIn.addEventListener('change', () => {
    if (!checkIn.value) return;
    checkOut.min = addDays(checkIn.value, 1);
    if (checkOut.value && checkOut.value <= checkIn.value) {
      checkOut.value = '';
      const error = form.querySelector('[data-error-for="checkOut"]');
      if (error) error.textContent = '';
    }
  });

  clearErrorOnInput(form);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFieldErrors(form);

    const search = readSearch(form);
    if (!validateSearch(form, search)) return;
    renderResults(search);
  });
}
