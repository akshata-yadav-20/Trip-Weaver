import { apiFetch } from '../api.js';
import { renderInto } from '../itinerary-view.js';
import { downloadItineraryPdf } from '../pdf-export.js';
import { showToast } from '../ui.js';

function getPublicId() {
  const match = window.location.pathname.match(/^\/shared\/([a-f0-9]{32})\/?$/i);
  if (match) return match[1].toLowerCase();
  const queryId = new URLSearchParams(window.location.search).get('t');
  return queryId && /^[a-f0-9]{32}$/i.test(queryId) ? queryId.toLowerCase() : null;
}

export async function init() {
  const loading = document.getElementById('shared-loading');
  const errorState = document.getElementById('shared-error');
  const content = document.getElementById('shared-content');
  const output = document.getElementById('shared-itinerary');
  const print = document.getElementById('shared-print');
  const download = document.getElementById('shared-download');
  let currentTrip = null;

  const publicId = getPublicId();
  if (!publicId) {
    loading.hidden = true;
    errorState.hidden = false;
    return;
  }

  try {
    const payload = await apiFetch(`/api/shared/${publicId}`);
    const trip = payload.trip;
    currentTrip = trip;
    document.title = `${trip.title} · Shared via TRIP WEAVER`;
    renderInto(output, trip.itinerary, { primaryHeading: true });
    loading.hidden = true;
    errorState.hidden = true;
    content.hidden = false;
  } catch (error) {
    loading.hidden = true;
    content.hidden = true;
    errorState.hidden = false;
    if (error.status && error.status !== 404) {
      const copy = errorState.querySelector('p:not(.eyebrow)');
      if (copy) {
        copy.textContent =
          'We could not open this shared itinerary right now. Please check your connection and try again.';
      }
    }
  }

  print?.addEventListener('click', () => window.print());

  download?.addEventListener('click', () => {
    if (!currentTrip) return;
    try {
      downloadItineraryPdf(currentTrip.itinerary);
      showToast('PDF downloaded.');
    } catch (error) {
      console.error('PDF export failed:', error);
      showToast('Could not create the PDF. Please try again.', 'error');
    }
  });
}
