/* About page — how data is made, labels, partners */

import { api } from '../lib/api.js';
import { register } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader } from '../lib/ui.js';

export const aboutPage = {
  title: 'About — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'About TripWeaver India',
        title: 'Honest data, clearly labelled.',
        lede: 'TripWeaver is a demonstration full-stack travel platform: curated destination guides, multimodal route comparison, AI-assisted itineraries and practical trip tools. Nothing here is a live booking engine.',
        actions: `<a class="btn btn-ghost" href="/">${icon('arrow-left')}Back to home</a>`
      })}
      <section class="section-tight">
        <div class="container" id="about-host">${inlineLoader('Loading…')}</div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#about-host');
    try {
      const meta = await api.get('/meta', { auth: false });
      host.innerHTML = `
        <div class="grid-2 mt-3">
          <div class="card card-pad">
            <h3>How TripWeaver works</h3>
            <ul class="prose mt-1" style="padding-left:18px">
              <li><strong>Curated content.</strong> Destination guides, food, festivals, experiences and safety guidance are editorially curated from public sources such as Wikimedia Commons and official tourism sites.</li>
              <li><strong>Route estimates.</strong> Rail, flight, bus, cab and road options come from curated corridors with honest buffers. They are labelled DEMO, ESTIMATED or SCHEDULED — never as live availability.</li>
              <li><strong>AI drafts only.</strong> The planner is generated deterministically first, then optionally through Gemini with structured output and validation. AI output is never presented as live fact.</li>
              <li><strong>External bookings.</strong> Trips end at a partner site. TripWeaver never takes payment, holds inventory or confirms a booking.</li>
              <li><strong>Your data.</strong> Plans, expenses, groups and journal entries belong to you. Export them any time from your profile.</li>
            </ul>
          </div>
          <div class="card card-pad">
            <h3>Data labels you will see</h3>
            <table width="100%" class="mt-2">
              <thead><tr><th>Label</th><th>What it means</th></tr></thead>
              <tbody>
                <tr><td><strong>LIVE_VERIFIED</strong></td><td class="small">Fetched live from an official provider during this session (for example weather).</td></tr>
                <tr><td><strong>SCHEDULED</strong></td><td class="small">Published schedule data; may change. Not necessarily live availability.</td></tr>
                <tr><td><strong>ESTIMATED</strong></td><td class="small">Calculated or derived from assumptions and editable inputs.</td></tr>
                <tr><td><strong>DEMO</strong></td><td class="small">Illustrative demonstration data, not a live market feed.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="card card-pad mt-4">
          <h3>Partners and sources</h3>
          <p class="small muted">OpenStreetMap · Open-Meteo · Wikimedia Commons · Wikipedia · IRCTC · Booking.com · Goibibo · redBus · Ola · Uber · MakeMyTrip · EaseMyTrip · Airbnb · Viator · GetYourGuide · Google Maps.</p>
          <p class="small muted">Every image carries its author, licence and source where available; otherwise an SVG placeholder is shown.</p>
        </div>
        <div class="data-note mt-4">${icon('info')} TripWeaver India is a portfolio demonstration. It is not affiliated with any transport operator, booking partner or government tourism body.</div>
      `;
      refreshIcons(host);
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'about-retry' });
      host.querySelector('#about-retry')?.addEventListener('click', () => aboutPage.mount(ctx, root));
    }
  }
};

register('/about', aboutPage);
