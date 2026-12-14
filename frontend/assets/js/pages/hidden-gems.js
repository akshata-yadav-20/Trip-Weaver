/* Hidden gems and quiet detours */

import { api, queryString } from '../lib/api.js';
import { register, replaceQuery } from '../lib/router.js';
import {
  escapeHtml, icon, refreshIcons, imageFallback, formatDate
} from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, statusLegend } from '../lib/ui.js';
import { createMap, addDestinationMarkers, mapFallbackText } from '../lib/map.js';

export const hiddenGemsPage = {
  title: 'Hidden gems — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'The quiet list',
        title: 'Places that reward the extra detour.',
        lede: 'A short, editor-curated shelf of lesser-visited corners. Fewer crowds is not a guarantee, and opening times change — check locally before you build a day around one.',
        actions: `<a class="btn btn-ghost" href="#/explore">${icon('compass')}All destinations</a><a class="btn btn-ghost" href="#/festivals">${icon('calendar-days')}Festival calendar</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="between" style="flex-wrap:wrap;gap:12px">
            <div class="field" style="min-width:280px;max-width:420px">
              <label for="gem-destination">Destination</label>
              <select class="select" id="gem-destination"><option value="">All hidden gems</option></select>
            </div>
            ${statusLegend({ compact: true })}
          </div>
          <div class="split mt-3" style="grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);align-items:start">
            <div id="gem-results">${inlineLoader('Loading quiet corners…')}</div>
            <aside class="stack sticky">
              <div class="map-panel">
                <div class="map" id="gem-map" style="height:340px" aria-label="Map of hidden gems across India"></div>
                <div class="map-chip-row"><span class="map-chip">${icon('map')} OpenStreetMap</span><span class="map-chip">${icon('gem')} Hidden gems</span></div>
              </div>
              <div class="note-panel"><h4>What “hidden” means here</h4><p>Editorially quieter than the headline sight nearby — not secret and not empty. Local families visit these places too. Go gently, do not block lanes for photos, and never enter closed heritage areas.</p></div>
              <div class="data-note">${icon('info')} Entry fees, timings and access are curated notes. They are not live and may be out of date.</div>
            </aside>
          </div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const select = root.querySelector('#gem-destination');
    const results = root.querySelector('#gem-results');
    const mapEl = root.querySelector('#gem-map');
    let gems = [];
    let map = null;
    let destinations = [];

    const drawMap = (rows) => {
      if (!mapEl) return;
      if (!window.L) { mapFallbackText(mapEl); return; }
      if (map) { try { map.remove(); } catch { /* ignore */ } }
      map = createMap(mapEl, { center: [22.8, 79.2], zoom: 5, scrollWheelZoom: false });
      if (!map) { mapFallbackText(mapEl); return; }
      const points = addDestinationMarkers(map, rows.map((gem) => ({
        id: gem.destinationId || gem.id,
        name: gem.name,
        lat: gem.lat,
        lng: gem.lng,
        hidden: true
      })), { maxZoom: 9 });
      if (!points.length) map.setView([22.8, 79.2], 5);
    };

    const render = () => {
      const destinationId = select.value;
      const rows = destinationId ? gems.filter((gem) => gem.destinationId === destinationId) : gems;
      if (!rows.length) {
        results.innerHTML = emptyState({ iconName: 'gem', title: 'No gems for this destination yet', body: 'Our editors add to this shelf slowly. Explore the main destination guide for attractions and day trips.', action: { label: 'Explore destinations', href: '#/explore' } });
      } else {
        results.innerHTML = `
          <div class="stack">
            ${rows.map((gem) => `
              <article class="card gem-card" style="display:grid;grid-template-columns:180px 1fr;overflow:hidden">
                <img src="${escapeHtml(imageFallback(gem.image))}" alt="${escapeHtml(gem.name)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;min-height:160px">
                <div class="card-pad">
                  <div class="between" style="align-items:flex-start">
                    <div>
                      <span class="tag teal">${escapeHtml(gem.category || 'Detour')}</span>
                      <h3 style="margin-top:6px">${escapeHtml(gem.name)}</h3>
                    </div>
                    ${gem.destinationName ? `<a class="btn-link small" href="#/destination/${encodeURIComponent(gem.destinationId)}">${escapeHtml(gem.destinationName)} ${icon('arrow-right')}</a>` : ''}
                  </div>
                  <p class="small muted mt-1">${escapeHtml(gem.description || '')}</p>
                  <div class="row small muted mt-2" style="flex-wrap:wrap">
                    ${gem.entryFee ? `<span>${icon('ticket')} ${escapeHtml(gem.entryFee)}</span>` : ''}
                    ${gem.timings ? `<span>${icon('clock')} ${escapeHtml(gem.timings)}</span>` : ''}
                    ${gem.entryNote ? `<span>${escapeHtml(gem.entryNote)}</span>` : ''}
                  </div>
                  <div class="between mt-2">
                    ${gem.sourceUrl ? `<a class="btn-link tiny" href="${escapeHtml(gem.sourceUrl)}" target="_blank" rel="noopener">Reference ${icon('external-link')}</a>` : '<span></span>'}
                    <a class="btn btn-sm btn-soft" href="#/planner?destinationId=${encodeURIComponent(gem.destinationId || '')}">${icon('wand-sparkles')}Plan around this</a>
                  </div>
                </div>
              </article>
            `).join('')}
          </div>
        `;
      }
      refreshIcons(results);
      drawMap(rows);
      replaceQuery({ destinationId });
    };

    select.addEventListener('change', render);

    try {
      const [gemData, destinationData] = await Promise.all([
        api.get(`/attractions${queryString({ hidden: true })}`, { auth: false }),
        api.get('/destinations?limit=48', { auth: false })
      ]);
      gems = (Array.isArray(gemData) ? gemData : gemData.items || []).filter((gem) => Number.isFinite(Number(gem.lat)));
      destinations = destinationData.items || [];
      select.innerHTML = `<option value="">All hidden gems</option>${destinations.map((destination) => `<option value="${escapeHtml(destination.id)}">${escapeHtml(destination.name)}</option>`).join('')}`;
      if (ctx.query.destinationId) select.value = ctx.query.destinationId;
      render();
    } catch (error) {
      results.innerHTML = errorState(error, { retryId: 'gem-retry' });
      results.querySelector('#gem-retry')?.addEventListener('click', () => hiddenGemsPage.mount(ctx, root));
    }
  }
};

register('/hidden-gems', hiddenGemsPage);
