import { apiFetch, requireSession } from '../api.js';
import { DESTINATIONS_BY_STATE, INDIA_STATES } from '../india-destinations.js';
import { renderInto } from '../itinerary-view.js';
import { downloadItineraryPdf } from '../pdf-export.js';
import {
  clearAlert,
  clearFieldErrors,
  setAlert,
  setButtonLoading,
  setFieldError,
  showToast
} from '../ui.js';

const state = {
  request: null,
  itinerary: null,
  generation: 0,
  savedTripId: null,
  savePromise: null
};

function readForm(form) {
  const data = new FormData(form);
  return {
    state: String(data.get('state') || '').trim(),
    destination: String(data.get('destination') || '').trim(),
    days: Number(data.get('days')),
    pace: String(data.get('pace') || 'balanced'),
    interests: data.getAll('interests').map(String),
    notes: String(data.get('notes') || '').trim()
  };
}

function validateRequest(form, request) {
  let valid = true;
  if (!request.state) {
    setFieldError(form, 'state', 'Choose a state.');
    valid = false;
  }
  if (request.destination.length < 2) {
    setFieldError(form, 'destination', 'Enter a city or destination in India.');
    valid = false;
  }
  if (!Number.isInteger(request.days) || request.days < 1 || request.days > 14) {
    setFieldError(form, 'days', 'Choose between 1 and 14 days.');
    valid = false;
  }
  return valid;
}

function redirectToLogin() {
  const next = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

function ensureSaved() {
  if (state.savedTripId) return Promise.resolve(state.savedTripId);
  if (state.savePromise) return state.savePromise;
  if (!state.itinerary || !state.request) return Promise.resolve(null);

  const generation = state.generation;
  const itinerary = state.itinerary;
  const request = state.request;

  const promise = apiFetch('/api/trips', {
    method: 'POST',
    body: {
      title: itinerary.title,
      isPublic: false,
      request,
      itinerary
    }
  })
    .then((payload) => {
      if (state.generation === generation) {
        state.savedTripId = payload.trip.id;
        showToast('Trip saved to My Trips.');
      }
      return payload.trip.id;
    })
    .catch((error) => {
      if (error.status === 401) {
        if (state.generation === generation) redirectToLogin();
        return null;
      }
      if (state.generation === generation) {
        showToast(error.message || 'Could not save this trip to My Trips.', 'error');
      }
      return null;
    })
    .finally(() => {
      if (state.generation === generation) state.savePromise = null;
    });

  state.savePromise = promise;
  return promise;
}

function populateStateSelect(select) {
  const placeholder = new Option('Choose a state', '');
  const options = INDIA_STATES.map((state) => new Option(state.name, state.name));
  select.replaceChildren(placeholder, ...options);
}

function updateDestinationChoices(elements, { preserveValue = false } = {}) {
  const { stateSelect, destinationInput, destinationOptions, destinationHint } = elements;
  const state = stateSelect.value;
  const places = state ? DESTINATIONS_BY_STATE[state] || [] : [];

  destinationOptions.replaceChildren(...places.map((place) => new Option(place, place)));
  destinationInput.disabled = !state;

  if (preserveValue) {
    // The caller has already filled the destination from a link.
  } else {
    destinationInput.value = '';
  }

  if (!state) {
    destinationInput.placeholder = 'Choose a state first';
    destinationHint.textContent = 'Choose a state first.';
    return;
  }

  destinationInput.placeholder = `Search ${places.length} places in ${state}, or type your own`;
  destinationHint.textContent = `${places.length} suggested places in ${state}. Start typing to search, or enter any destination not listed.`;
}

function prefillDestination(query, elements) {
  if (!query) {
    updateDestinationChoices(elements);
    return;
  }

  const lower = query.toLocaleLowerCase('en-IN');
  let matchedState = INDIA_STATES
    .filter((state) => lower === state.name.toLocaleLowerCase('en-IN') || lower.includes(state.name.toLocaleLowerCase('en-IN')))
    .sort((a, b) => b.name.length - a.name.length)[0];

  if (!matchedState) {
    const firstPart = query.split(',')[0].trim().toLocaleLowerCase('en-IN');
    const candidates = Object.entries(DESTINATIONS_BY_STATE).filter(([, places]) =>
      places.some((place) => {
        const placeLower = place.toLocaleLowerCase('en-IN');
        return placeLower === firstPart || placeLower === lower;
      })
    );
    if (candidates.length === 1) matchedState = { name: candidates[0][0] };
  }

  if (!matchedState) {
    updateDestinationChoices(elements);
    return;
  }

  elements.stateSelect.value = matchedState.name;
  updateDestinationChoices(elements, { preserveValue: true });
  const stateLower = matchedState.name.toLocaleLowerCase('en-IN');
  const parts = query
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => part.toLocaleLowerCase('en-IN') !== stateLower);
  elements.destinationInput.value = (parts.join(', ') || matchedState.name).slice(0, 120);
}

export async function init() {
  const form = document.getElementById('generator-form');
  const alert = form?.querySelector('[data-form-alert]');
  const loading = document.getElementById('generator-loading');
  const resultSection = document.getElementById('result-section');
  const output = document.getElementById('itinerary-output');
  const generateButton = document.getElementById('generate-button');
  const printButton = document.getElementById('print-itinerary');
  const downloadButton = document.getElementById('download-pdf');
  const stateSelect = document.getElementById('destination-state');
  const destinationInput = document.getElementById('destination');
  const destinationOptions = document.getElementById('destination-options');
  const destinationHint = document.getElementById('destination-hint');
  if (!form || !stateSelect || !destinationInput || !destinationOptions || !destinationHint) return;

  try {
    const user = await requireSession();
    if (!user) return;
  } catch (error) {
    setAlert(alert, error.message || 'Could not check your session. Please refresh.');
    return;
  }

  const destinationElements = {
    stateSelect,
    destinationInput,
    destinationOptions,
    destinationHint
  };
  populateStateSelect(stateSelect);
  prefillDestination(
    new URLSearchParams(window.location.search).get('destination'),
    destinationElements
  );

  stateSelect.addEventListener('change', () => {
    for (const field of ['state', 'destination']) {
      const error = form.querySelector(`[data-error-for="${field}"]`);
      if (error) error.textContent = '';
    }
    stateSelect.removeAttribute('aria-invalid');
    destinationInput.removeAttribute('aria-invalid');
    updateDestinationChoices(destinationElements);
    if (stateSelect.value) destinationInput.focus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAlert(alert);
    clearFieldErrors(form);

    const request = readForm(form);
    if (!validateRequest(form, request)) return;

    setButtonLoading(generateButton, true, 'Building your plan…');
    if (loading) loading.hidden = false;
    if (resultSection) resultSection.hidden = true;
    loading?.scrollIntoView({ block: 'center' });

    try {
      const payload = await apiFetch('/api/itineraries/generate', {
        method: 'POST',
        body: request
      });
      state.generation += 1;
      state.request = request;
      state.itinerary = payload.itinerary;
      state.savedTripId = null;
      state.savePromise = null;

      renderInto(output, state.itinerary);
      resultSection.hidden = false;
      resultSection.scrollIntoView({ block: 'start' });
    } catch (error) {
      if (error.status === 401) {
        redirectToLogin();
        return;
      }
      if (error.fields) {
        for (const [field, message] of Object.entries(error.fields)) {
          setFieldError(form, field, message);
        }
      }
      const message = error.message || 'Could not build your itinerary. Please try again.';
      setAlert(alert, message);
      showToast(message, 'error');
      alert?.scrollIntoView({ block: 'center' });
    } finally {
      if (loading) loading.hidden = true;
      setButtonLoading(generateButton, false);
    }
  });

  printButton?.addEventListener('click', () => {
    if (!state.itinerary) return;
    void ensureSaved();
    window.print();
  });

  downloadButton?.addEventListener('click', () => {
    if (!state.itinerary) return;
    void ensureSaved();
    try {
      downloadItineraryPdf(state.itinerary);
    } catch (error) {
      console.error('PDF export failed:', error);
      showToast('Could not create the PDF. Please try again.', 'error');
    }
  });
}
