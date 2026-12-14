/* Live-ish weather via Open-Meteo with forecast cards */

import { api } from '../lib/api.js';
import { register } from '../lib/router.js';
import {
  escapeHtml, icon, refreshIcons, formatDateShort, inr
} from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState } from '../lib/ui.js';
import { weatherLine } from '../lib/charts.js';

const ICON_BY_CODE = {
  0: 'sun', 1: 'sun', 2: 'cloud-sun', 3: 'cloud', 45: 'fog', 48: 'fog',
  51: 'cloud-drizzle', 53: 'cloud-drizzle', 55: 'cloud-drizzle',
  56: 'cloud-sleet', 57: 'cloud-sleet', 61: 'cloud-rain', 63: 'cloud-rain',
  65: 'cloud-rain', 66: 'cloud-sleet', 67: 'cloud-sleet',
  71: 'cloud-snow', 73: 'cloud-snow', 75: 'cloud-snow', 77: 'cloud-snow',
  80: 'cloud-rain', 81: 'cloud-rain', 82: 'cloud-rain',
  85: 'cloud-snow', 86: 'cloud-snow',
  95: 'cloud-lightning', 96: 'cloud-lightning', 99: 'cloud-lightning'
};

export const weatherPage = {
  title: 'Weather — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Forecast',
        title: 'Weather for your destination dates.',
        lede: 'Live forecast from Open-Meteo, labelled LIVE_VERIFIED. Beyond seven days confidence drops, and forecasts change — treat this as planning context, not a booking decision.',
        actions: `<a class="btn btn-ghost" href="#/safety">${icon('shield-check')}Safety guidance</a><a class="btn btn-ghost" href="#/routes">${icon('route')}Plan the journey</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card card-pad">
            <form id="weather-form" class="search-panel" style="grid-template-columns:1fr 1fr auto">
              <div class="field"><label for="weather-q">Destination</label><input class="input" id="weather-q" type="search" placeholder="Leh, Jaipur, Rishikesh…" value="Leh"></div>
              <div class="field"><label for="weather-days">Days ahead</label><select class="select" id="weather-days">${[3, 5, 7].map((d) => `<option value="${d}" ${d === 3 ? 'selected' : ''}>${d}-day forecast</option>`).join('')}</select></div>
              <div class="field"><label>&nbsp;</label><button class="btn btn-primary" type="submit">${icon('search')}Forecast</button></div>
            </form>
          </div>
          <div id="weather-host">${inlineLoader('Loading forecast…')}</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#weather-host');
    const form = root.querySelector('#weather-form');

    const render = async (query) => {
      host.innerHTML = inlineLoader('Loading forecast…');
      try {
        const data = await api.get(`/weather?lat=${query.lat}&lng=${query.lng}&days=${query.days}`, { auth: false });
        const place = data.placeName || query.label || `${query.lat.toFixed(4)}, ${query.lng.toFixed(4)}`;
        const current = data.current || {};
        const daily = data.daily || [];
        const stale = Boolean(data.stale);
        host.innerHTML = `
          <div class="weather-now">
            <div class="between">
              <div>
                <span class="eyebrow no-rule">${escapeHtml(place)}</span>
                <h1 style="font-size:2.4rem;line-height:1">${current.temperature ?? '—'}<span style="font-size:1rem">°C</span></h1>
                <p class="mt-1 small muted">${escapeHtml(current.summary || 'No description')} · feels like ${current.feelsLike ?? '—'}°C</p>
                <div class="row small muted mt-1">
                  <span>${icon('droplet')} Humidity ${current.humidity ?? '—'}%</span>
                  <span>${icon('wind')} Wind ${current.windSpeed ?? '—'} km/h</span>
                  <span>${icon('sun')} ${current.isDay ? 'Day' : 'Night'}</span>
                </div>
              </div>
              <div style="text-align:right"><div class="tiny muted">${icon('cloud')} ${escapeHtml(current.code != null ? ICON_BY_CODE[current.code] || '' : '')} ${data.source?.name || 'Open-Meteo'}</div></div>
            </div>
          </div>
          <div class="split mt-4" style="grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);align-items:start">
            <div class="card card-pad">
              <div class="between"><span class="eyebrow no-rule">Seven-day outlook</span><span class="tag">${stale ? `ESTIMATED · cached ${data.staleAgeMinutes || 0}m ago` : 'LIVE_VERIFIED · Open-Meteo'}</span></div>
              <div class="chart-box mt-2" style="height:240px"><canvas id="weather-chart" aria-label="Daily high and low temperatures"></canvas></div>
              <div class="mt-3">
                <table class="forecast-table" width="100%">
                  <thead>
                    <tr><th>Day</th><th>Summary</th><th>High</th><th>Low</th><th>Rain</th></tr>
                  </thead>
                  <tbody>
                    ${daily.slice(0, 7).map((day) => `
                      <tr>
                        <td><strong>${formatDateShort(day.date)}</strong></td>
                        <td>${escapeHtml(day.summary || '')}</td>
                        <td>${day.maxTemp != null ? `${Math.round(day.maxTemp)}°C` : '—'}</td>
                        <td>${day.minTemp != null ? `${Math.round(day.minTemp)}°C` : '—'}</td>
                        <td>${day.precipitationSum != null ? `${day.precipitationSum} mm` : '—'}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
            <aside class="stack">
              <div class="card card-pad">
                <span class="eyebrow no-rule">How to read this</span>
                <p class="small">Today’s values come from the latest model run and can shift several times a day. Hill weather changes fast — check again the morning of travel.</p>
                <p class="tiny muted mt-2">${icon('shield-check')} ${escapeHtml(data.note || '')}</p>
                <p class="tiny muted">${escapeHtml(data.source?.attribution || 'Weather data by Open-Meteo.com')}</p>
              </div>
              <div class="data-note">${icon('info')} Never plan a high pass, rafting run or waterfall visit on a forecast alone. Local IMD and forest-department alerts override any app weather card.</div>
            </aside>
          </div>
        `;
        refreshIcons(host);
        if (window.Chart) {
          weatherLine(
            host.querySelector('#weather-chart'),
            daily.map((d) => d.date),
            daily.map((d) => d.maxTemp ?? null),
            daily.map((d) => d.minTemp ?? null),
            daily.map((d) => d.precipitationSum ?? 0)
          );
        }
      } catch (error) {
        host.innerHTML = errorState(error, { retryId: 'weather-retry' });
        host.querySelector('#weather-retry')?.addEventListener('click', () => render(query));
      }
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const label = form.querySelector('#weather-q').value.trim() || 'Leh';
      try {
        const places = await api.get(`/places/search?q=${encodeURIComponent(label)}`, { auth: false });
        const place = (places.items || places || [])[0];
        if (!place) { host.innerHTML = errorState({ message: 'Could not find that destination. Try a city name.' }, { retryId: 'weather-retry' }); return; }
        render({ lat: Number(place.lat), lng: Number(place.lng), label: place.label || place.name, days: Number(form.querySelector('#weather-days').value) || 3 });
      } catch (error) {
        host.innerHTML = errorState(error, { retryId: 'weather-retry' });
      }
    });

    render({ lat: 34.15, lng: 77.58, label: 'Leh', days: 3 });
  }
};

register('/weather', weatherPage);
