/* Explore destinations */

import { api, queryString } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, replaceQuery, navigate } from '../lib/router.js';
import { escapeHtml, icon, titleCase, debounce, refreshIcons } from '../lib/utils.js';
import { destinationCard } from '../components/cards.js';
import { destinationCardSkeleton } from '../lib/placeholder.js';
import { createMap, addDestinationMarkers, mapFallbackText } from '../lib/map.js';
import { emptyState, errorState, pageHero, toast } from '../lib/ui.js';

const REGIONS = ['North', 'South', 'East', 'West', 'Central', 'Northeast'];

function filterBar(state, categories, states) {
  return `
    <form class="filter-panel card" id="explore-filters">
      <div class="filter-bar">
        <div class="field">
          <label for="explore-q">Search guides</label>
          <div class="input-icon-wrap">${icon('search')}<input class="input" id="explore-q" name="q" type="search" placeholder="Place, state or mood" value="${escapeHtml(state.q || '')}"></div>
        </div>
        <div class="field">
          <label for="explore-category">Category</label>
          <select class="select" id="explore-category" name="category">
            <option value="">All categories</option>
            ${categories.map((category) => `<option value="${escapeHtml(category.id)}" ${state.category === category.id ? 'selected' : ''}>${escapeHtml(category.name)} (${category.count})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="explore-region">Region</label>
          <select class="select" id="explore-region" name="region">
            <option value="">All of India</option>
            ${REGIONS.map((region) => `<option value="${escapeHtml(region)}" ${state.region === region ? 'selected' : ''}>${escapeHtml(region)}</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-primary" type="submit">${icon('search')}Show</button>
      </div>
      <div class="inline-fields mt-2">
        <div class="field">
          <label for="explore-state">State</label>
          <select class="select" id="explore-state" name="state">
            <option value="">Every state</option>
            ${states.map((item) => `<option value="${escapeHtml(item.id)}" ${state.state === item.id ? 'selected' : ''}>${escapeHtml(item.name)} (${item.destinationCount || 0})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="explore-budget">Daily mid-range budget</label>
          <select class="select" id="explore-budget" name="budget">
            <option value="">Any budget</option>
            <option value="budget" ${state.budget === 'budget' ? 'selected' : ''}>Under ₹2,500 / day</option>
            <option value="mid" ${state.budget === 'mid' ? 'selected' : ''}>₹2,500–₹6,000 / day</option>
            <option value="comfort" ${state.budget === 'comfort' ? 'selected' : ''}>Comfort, above ₹6,000 / day</option>
          </select>
        </div>
        <div class="field">
          <label for="explore-sort">Sort by</label>
          <select class="select" id="explore-sort" name="sort">
            <option value="featured" ${!state.sort || state.sort === 'featured' ? 'selected' : ''}>Editor's pick</option>
            <option value="name" ${state.sort === 'name' ? 'selected' : ''}>Name A–Z</option>
            <option value="budget" ${state.sort === 'budget' ? 'selected' : ''}>Lowest daily budget</option>
            <option value="days" ${state.sort === 'days' ? 'selected' : ''}>Shortest ideal stay</option>
          </select>
        </div>
        <div class="field">
          <label for="explore-vibe">Special</label>
          <select class="select" id="explore-vibe" name="vibe">
            <option value="">Everything</option>
            <option value="offbeat" ${state.vibe === 'offbeat' ? 'selected' : ''}>Offbeat only</option>
            <option value="weekend" ${state.vibe === 'weekend' ? 'selected' : ''}>Weekend-friendly</option>
            <option value="budget">Budget-friendly</option>
          </select>
        </div>
      </div>
      <div class="active-filters" id="active-filters"></div>
    </form>
  `;
}

function activeFilterChips(state, categories, states) {
  const chips = [];
  if (state.q) chips.push({ key: 'q', label: `“${state.q}”` });
  if (state.category) chips.push({ key: 'category', label: categories.find((item) => item.id === state.category)?.name || titleCase(state.category) });
  if (state.region) chips.push({ key: 'region', label: state.region });
  if (state.state) chips.push({ key: 'state', label: states.find((item) => item.id === state.state)?.name || titleCase(state.state) });
  if (state.budget) chips.push({ key: 'budget', label: { budget: 'Budget stays', mid: 'Mid-range', comfort: 'Comfort' }[state.budget] || state.budget });
  if (state.vibe) chips.push({ key: 'vibe', label: { offbeat: 'Offbeat', weekend: 'Weekend', budget: 'Budget-friendly' }[state.vibe] || state.vibe });
  if (!chips.length) return '<span class="tiny muted">Showing every guide. Narrow the list with the filters above.</span>';
  return `${chips.map((chip) => `<button type="button" class="chip active" data-clear-filter="${escapeHtml(chip.key)}">${escapeHtml(chip.label)} ${icon('x')}</button>`).join('')}<button type="button" class="btn-link small" data-clear-all>Clear all</button>`;
}

export const explorePage = {
  title: 'Explore India — TripWeaver',
  async render(ctx) {
    const state = { ...ctx.query };
    return `
      ${pageHero({
        eyebrow: 'Explore',
        title: 'Find the India you came for.',
        lede: 'Mountains or backwaters, a long weekend or a slow month. Filter 37 curated guides by landscape, budget and season — then open the map.',
        actions: `<a class="btn btn-ghost" href="#/planner">${icon('sparkles')}Draft a trip instead</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div id="explore-filters-host">
            ${filterBar(state, store.state.meta?.categories || [], [])}
          </div>
          <div class="explore-layout mt-3">
            <div>
              <div class="between mb-2">
                <p class="results-count" id="explore-count">Loading guides…</p>
                <div class="segmented" role="group" aria-label="Layout">
                  <button type="button" class="active" data-view="grid">${icon('grid-2x2')} Grid</button>
                  <button type="button" data-view="map">${icon('map')} Map first</button>
                </div>
              </div>
              <div id="explore-results" class="explore-results grid-2">${destinationCardSkeleton(6)}</div>
              <div id="explore-pagination" class="pagination"></div>
            </div>
            <aside class="map-side">
              <div class="map-panel">
                <div class="map" id="explore-map" aria-label="Map of filtered destinations"></div>
                <div class="map-chip-row"><span class="map-chip" id="map-chip-label">${icon('map-pin')} Loading pins</span></div>
              </div>
              <div class="data-note mt-2">${icon('info')} Pins are curated destination entries. Distances and road times are not shown unless you open a journey comparison.</div>
            </aside>
          </div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    let state = { ...ctx.query };
    let categories = store.state.meta?.categories || [];
    let states = [];
    const formHost = root.querySelector('#explore-filters-host');
    const resultsHost = root.querySelector('#explore-results');
    const paginationHost = root.querySelector('#explore-pagination');
    const countHost = root.querySelector('#explore-count');
    const mapEl = root.querySelector('#explore-map');
    let currentItems = [];
    let totalPages = 1;
    let loadSeq = 0;

    try {
      const [meta, stateData] = await Promise.all([
        categories.length ? Promise.resolve({ categories }) : api.get('/meta', { auth: false }),
        api.get('/states', { auth: false }).catch(() => [])
      ]);
      categories = meta.categories || categories;
      states = Array.isArray(stateData) ? stateData : stateData.items || [];
      formHost.innerHTML = filterBar(state, categories, states);
      refreshIcons(formHost);
    } catch (error) {
      toast(error.message, { type: 'error' });
    }

    const bindFilters = () => {
      const form = formHost.querySelector('#explore-filters');
      if (!form) return;
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        collect();
      });
      form.querySelector('#explore-q')?.addEventListener('input', debounce(() => collect(), 380));
      ['category', 'region', 'state', 'budget', 'sort', 'vibe'].forEach((name) => {
        form.querySelector(`[name="${name}"]`)?.addEventListener('change', () => collect());
      });
      form.querySelectorAll('[data-clear-filter]').forEach((button) => button.addEventListener('click', () => {
        const key = button.dataset.clearFilter;
        state[key] = '';
        if (key === 'state') form.querySelector('#explore-state').value = '';
        if (key === 'category') form.querySelector('#explore-category').value = '';
        if (key === 'region') form.querySelector('#explore-region').value = '';
        if (key === 'budget') form.querySelector('#explore-budget').value = '';
        if (key === 'vibe') form.querySelector('#explore-vibe').value = '';
        if (key === 'q') { state.q = ''; form.querySelector('#explore-q').value = ''; }
        state.page = 1;
        load();
      }));
      form.querySelector('[data-clear-all]')?.addEventListener('click', () => {
        state = { sort: 'featured' };
        formHost.innerHTML = filterBar(state, categories, states);
        refreshIcons(formHost);
        bindFilters();
        load();
      });
    };

    const collect = () => {
      const form = formHost.querySelector('#explore-filters');
      if (!form) return;
      const data = Object.fromEntries(new FormData(form).entries());
      state = {
        q: data.q?.trim() || '',
        category: data.category || '',
        region: data.region || '',
        state: data.state || '',
        budget: data.budget || '',
        sort: data.sort || 'featured',
        vibe: data.vibe || '',
        page: 1
      };
      load();
    };

    const load = async () => {
      const seq = ++loadSeq;
      const chip = root.querySelector('#map-chip-label');
      if (chip) chip.innerHTML = `${icon('map-pin')} Loading pins…`;
      const params = {
        q: state.q,
        category: state.category,
        region: state.region,
        state: state.state || state.stateId,
        budget: state.budget,
        sort: state.sort,
        page: state.page || 1,
        limit: 12,
        offbeat: state.vibe === 'offbeat' ? 'true' : '',
        weekend: state.vibe === 'weekend' ? 'true' : '',
        budgetFriendly: state.vibe === 'budget' ? 'true' : ''
      };
      resultsHost.innerHTML = destinationCardSkeleton(4);
      paginationHost.innerHTML = '';
      try {
        const data = await api.get(`/destinations${queryString(params)}`, { auth: false });
        if (seq !== loadSeq) return;
        currentItems = data.items || [];
        totalPages = data.pages || 1;
        countHost.innerHTML = `<strong>${data.total || 0}</strong> ${data.total === 1 ? 'guide' : 'guides'} ${state.q ? `matching “${escapeHtml(state.q)}”` : 'across India'}`;
        if (!currentItems.length) {
          resultsHost.innerHTML = emptyState({ iconName: 'search-x', title: 'No guides match that combination', body: 'Try widening the region or clearing the budget filter. Offbeat guides are often smaller places.', action: { label: 'Reset filters', href: '#/explore' } });
        } else {
          resultsHost.className = 'explore-results grid-2';
          resultsHost.innerHTML = currentItems.map((destination) => destinationCard(destination, { saved: store.isSaved('destinations', destination.id) })).join('');
          refreshIcons(resultsHost);
        }
        paginationHost.innerHTML = totalPages > 1 ? Array.from({ length: totalPages }, (_, index) => `
          <button type="button" class="page-btn ${Number(state.page || 1) === index + 1 ? 'active' : ''}" data-page="${index + 1}" ${Number(state.page || 1) === index + 1 ? 'aria-current="page"' : ''}>${index + 1}</button>
        `).join('') : '';

        const form = formHost.querySelector('#explore-filters');
        const activeHost = form?.querySelector('#active-filters');
        if (activeHost) activeHost.innerHTML = activeFilterChips(state, categories, states);

        const chip = root.querySelector('#map-chip-label');
        if (chip) chip.innerHTML = `${icon('map-pin')} ${currentItems.length} of ${data.total} guides`;

        if (mapEl && window.L) {
          const map = createMap(mapEl, { center: [22.8, 79.2], zoom: 4.6 });
          if (map) addDestinationMarkers(map, currentItems.map((destination) => ({ ...destination, href: `#/destination/${destination.id}` })));
          else mapFallbackText(mapEl);
        } else if (mapEl) {
          mapFallbackText(mapEl);
        }

        replaceQuery({ ...state, page: Number(state.page || 1) > 1 ? state.page : '' });
        bindFilters();
      } catch (error) {
        if (seq !== loadSeq) return;
        resultsHost.innerHTML = errorState(error, { retryId: 'explore-retry' });
        root.querySelector('#explore-retry')?.addEventListener('click', load);
        countHost.textContent = '';
        if (chip) chip.innerHTML = `${icon('map-off')} Pins unavailable`;
        if (mapEl && !mapEl._twMap) {
          mapEl.innerHTML = '';
          mapFallbackText(mapEl, 'Map pins could not load. Use Try again to refresh this search.');
        }
      }
    };

    root.addEventListener('click', (event) => {
      const pageButton = event.target.closest('[data-page]');
      if (pageButton) {
        state.page = Number(pageButton.dataset.page);
        load();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const saveButton = event.target.closest('[data-save-destination]');
      if (saveButton) {
        if (!store.isAuthed) {
          toast('Sign in to save destinations.', { type: 'info', action: { label: 'Sign in', onClick: () => navigate('/login') } });
          return;
        }
        const id = saveButton.dataset.saveDestination;
        const saved = store.isSaved('destinations', id);
        const action = saved ? api.delete(`/profile/saved/destinations/${id}`) : api.post('/profile/saved/destinations', { destinationId: id });
        action.then(() => {
          store.markSaved('destinations', id, !saved);
          saveButton.classList.toggle('saved', !saved);
          saveButton.setAttribute('aria-pressed', String(!saved));
          toast(saved ? 'Removed from saved destinations.' : 'Destination saved.', { type: 'success' });
        }).catch((error) => toast(error.message, { type: 'error' }));
      }
    });

    bindFilters();
    await load();

    root.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
      const view = button.dataset.view;
      root.querySelectorAll('[data-view]').forEach((item) => item.classList.toggle('active', item === button));
      const layout = root.querySelector('.explore-layout');
      if (layout) {
        layout.classList.toggle('map-first', view === 'map');
        const aside = layout.querySelector('.map-side');
        if (view === 'map' && aside) layout.prepend(aside);
        else if (aside) layout.appendChild(aside);
      }
      setTimeout(() => {
        const map = mapEl?._twMap;
        if (map) map.invalidateSize();
      }, 200);
    }));
  }
};

register('/explore', explorePage);
