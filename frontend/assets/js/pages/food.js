/* Regional food guide with destination and diet filters */

import { api } from '../lib/api.js';
import { register, replaceQuery } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState } from '../lib/ui.js';
import { foodCard } from '../components/cards.js';

export const foodPage = {
  title: 'Food trails — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Eat like a local',
        title: 'Menus are guides. The street corner is the truth.',
        lede: 'A region-by-region food notebook: what to look for, where it is usually eaten, and what to ask before you order. Restaurant names are editorial suggestions, not paid listings or live inventory.',
        actions: `<a class="btn btn-ghost" href="#/explore">${icon('compass')}Explore destinations</a><a class="btn btn-ghost" href="#/experiences">${icon('sparkles')}Experiences</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card card-pad">
            <form class="filter-bar" id="food-filters" style="grid-template-columns:1.4fr 1fr 1fr auto">
              <div class="field"><label for="food-q">Search a dish or place</label><input class="input" id="food-q" type="search" placeholder="e.g. lassi, Kolkata, bamboo shoot"></div>
              <div class="field"><label for="food-destination">Destination</label><select class="select" id="food-destination"><option value="">All of India</option></select></div>
              <div class="field"><label for="food-diet">Diet</label><select class="select" id="food-diet"><option value="">Everything</option><option value="veg">Vegetarian</option><option value="non-veg">Non-vegetarian</option><option value="vegan">Vegan-friendly</option></select></div>
              <div class="field"><label>&nbsp;</label><button class="btn btn-primary" type="submit">${icon('search')}Filter</button></div>
            </form>
            <p class="tiny muted mt-2">${icon('info')} All dishes are curated cultural suggestions. “Where” points to an area or a known establishment style; opening hours, menus and hygiene practices change.</p>
          </div>
          <div class="between mt-3"><div class="results-count" id="food-count">${inlineLoader('Loading the food notebook…')}</div><span class="tag">CURATED</span></div>
          <div id="food-results"></div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const form = root.querySelector('#food-filters');
    const results = root.querySelector('#food-results');
    const count = root.querySelector('#food-count');
    let dishes = [];
    let destinations = [];

    const render = () => {
      const q = form.querySelector('#food-q').value.trim().toLowerCase();
      const destinationId = form.querySelector('#food-destination').value;
      const diet = form.querySelector('#food-diet').value;
      let rows = dishes;
      if (q) rows = rows.filter((dish) => [dish.name, dish.description, dish.where, dish.destinationName].join(' ').toLowerCase().includes(q));
      if (destinationId) rows = rows.filter((dish) => dish.destinationId === destinationId);
      if (diet) rows = rows.filter((dish) => dish.type === diet || (diet === 'veg' && dish.type === 'vegan'));
      count.innerHTML = `<strong>${rows.length}</strong> curated ${rows.length === 1 ? 'dish' : 'dishes'}${destinationId ? ` in ${escapeHtml(destinations.find((d) => d.id === destinationId)?.name || destinationId)}` : ''}`;
      if (!rows.length) {
        results.innerHTML = emptyState({ iconName: 'utensils', title: 'No dishes match that search', body: 'Try a region, a sweet or a broader diet filter. The notebook covers the curated destination list.', action: { label: 'Reset filters', href: '#/food' } });
        return;
      }
      results.innerHTML = `<div class="grid-3">${rows.map((dish) => foodCard(dish)).join('')}</div>`;
      refreshIcons(results);
      replaceQuery({ q: q || '', destinationId, type: diet });
    };

    form.addEventListener('submit', (event) => { event.preventDefault(); render(); });
    form.querySelectorAll('select').forEach((select) => select.addEventListener('change', render));
    form.querySelector('#food-q')?.addEventListener('input', render);

    try {
      const [food, destinationData] = await Promise.all([
        api.get('/food', { auth: false }),
        api.get('/destinations?limit=48', { auth: false })
      ]);
      dishes = Array.isArray(food) ? food : food.items || [];
      destinations = destinationData.items || [];
      form.querySelector('#food-destination').innerHTML = `<option value="">All of India</option>${destinations.map((destination) => `<option value="${escapeHtml(destination.id)}">${escapeHtml(destination.name)} · ${escapeHtml(destination.stateName)}</option>`).join('')}`;
      if (ctx.query.q) form.querySelector('#food-q').value = ctx.query.q;
      if (ctx.query.destinationId) form.querySelector('#food-destination').value = ctx.query.destinationId;
      if (ctx.query.type) form.querySelector('#food-diet').value = ctx.query.type;
      render();
    } catch (error) {
      count.textContent = '';
      results.innerHTML = errorState(error, { retryId: 'food-retry' });
      results.querySelector('#food-retry')?.addEventListener('click', () => foodPage.mount(ctx, root));
    }
  }
};

register('/food', foodPage);
