/* Curated activities and experiences with external booking hand-off */

import { api, queryString } from '../lib/api.js';
import { register, replaceQuery } from '../lib/router.js';
import { escapeHtml, icon, inr, refreshIcons, imageFallback, titleCase, statusBadge } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast } from '../lib/ui.js';
import { openActivityBooking } from '../lib/booking.js';

function durationLabel(duration) {
  if (!duration) return '';
  return String(duration);
}

export const experiencesPage = {
  title: 'Experiences — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Things to do',
        title: 'Experiences worth building a day around.',
        lede: 'Editor-curated activity ideas with indicative starting prices. Guides, operators and availability live with the partner — TripWeaver does not sell seats or hold inventory.',
        actions: `<a class="btn btn-ghost" href="#/food">${icon('utensils')}Food trails</a><a class="btn btn-ghost" href="#/hidden-gems">${icon('gem')}Hidden gems</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card card-pad">
            <div class="filter-bar" style="grid-template-columns:1.4fr 1fr 1fr auto">
              <div class="field"><label for="exp-q">Search</label><input class="input" id="exp-q" type="search" placeholder="Rafting, pottery, sunrise walk…"></div>
              <div class="field"><label for="exp-destination">Destination</label><select class="select" id="exp-destination"><option value="">All of India</option></select></div>
              <div class="field"><label for="exp-category">Type</label><select class="select" id="exp-category"><option value="">Any experience</option></select></div>
              <div class="field"><label>&nbsp;</label><button class="btn btn-primary" type="submit">${icon('search')}Search</button></div>
            </div>
          </div>
          <div class="between mt-3"><div class="results-count" id="exp-count">${inlineLoader('Loading experiences…')}</div><span class="tag">CURATED</span></div>
          <div id="exp-results"></div>
          <div class="data-note mt-4">${icon('external-link')} “Find a guide” opens a partner search in a new tab. Prices shown here are indicative, not quotes, and may change by season and group size.</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const form = root.querySelector('.filter-bar');
    const results = root.querySelector('#exp-results');
    const count = root.querySelector('#exp-count');
    let activities = [];
    let destinations = [];
    let categories = [];

    const render = () => {
      const q = root.querySelector('#exp-q').value.trim().toLowerCase();
      const destinationId = root.querySelector('#exp-destination').value;
      const category = root.querySelector('#exp-category').value;
      let rows = activities;
      if (q) rows = rows.filter((activity) => [activity.name, activity.description, activity.destinationName, activity.category].join(' ').toLowerCase().includes(q));
      if (destinationId) rows = rows.filter((activity) => activity.destinationId === destinationId);
      if (category) rows = rows.filter((activity) => activity.category === category);
      count.innerHTML = `<strong>${rows.length}</strong> curated ${rows.length === 1 ? 'experience' : 'experiences'}`;
      if (!rows.length) {
        results.innerHTML = emptyState({ iconName: 'sparkles', title: 'No experiences match', body: 'Try a broader search or a different destination. New experiences are added editorially, not scraped in bulk.' });
        return;
      }
      results.innerHTML = `<div class="grid-3">${rows.map((activity) => `
        <article class="card experience-card card-hover">
          <div class="experience-media">
            <img src="${escapeHtml(imageFallback(activity.image))}" alt="${escapeHtml(activity.name)}" loading="lazy" width="480" height="300">
            ${statusBadge('CURATED', 'Editor curated')}
          </div>
          <div class="experience-body">
            <div class="between"><span class="tag teal">${escapeHtml(titleCase(activity.category || 'Experience'))}</span><span class="tiny muted">${escapeHtml(activity.destinationName || '')}</span></div>
            <h3>${escapeHtml(activity.name)}</h3>
            <p class="desc">${escapeHtml(activity.description || '')}</p>
            <div class="row small muted">
              ${activity.duration ? `<span>${icon('clock')} ${escapeHtml(durationLabel(activity.duration))}</span>` : ''}
              <span>${icon('map-pin')} ${escapeHtml(activity.destinationName || 'India')}</span>
            </div>
            <div class="experience-foot">
              <span><strong>${activity.priceFrom ? inr(activity.priceFrom) : 'Check locally'}</strong> <span class="tiny muted">indicative from / person</span></span>
              <div class="row" style="gap:4px">
                <a class="btn btn-sm btn-ghost" href="#/destination/${encodeURIComponent(activity.destinationId || '')}">${icon('map')}Guide</a>
                <button type="button" class="btn btn-sm btn-primary" data-activity="${escapeHtml(activity.id)}" data-name="${escapeHtml(activity.name)}" data-destination="${escapeHtml(activity.destinationName || '')}">Find a guide</button>
              </div>
            </div>
          </div>
        </article>
      `).join('')}</div>`;
      refreshIcons(results);
      replaceQuery({ q, destinationId, category });
    };

    form.addEventListener('submit', (event) => { event.preventDefault(); render(); });
    [root.querySelector('#exp-destination'), root.querySelector('#exp-category')].forEach((field) => field.addEventListener('change', render));
    root.querySelector('#exp-q').addEventListener('input', render);
    results.addEventListener('click', (event) => {
      const button = event.target.closest('[data-activity]');
      if (!button) return;
      openActivityBooking({ activityName: button.dataset.name, destinationName: button.dataset.destination, entityId: button.dataset.activity });
    });

    try {
      const [activityData, destinationData] = await Promise.all([
        api.get('/activities', { auth: false }),
        api.get('/destinations?limit=48', { auth: false })
      ]);
      activities = Array.isArray(activityData) ? activityData : activityData.items || [];
      destinations = destinationData.items || [];
      categories = [...new Set(activities.map((activity) => activity.category).filter(Boolean))].sort();
      root.querySelector('#exp-destination').innerHTML = `<option value="">All of India</option>${destinations.map((destination) => `<option value="${escapeHtml(destination.id)}">${escapeHtml(destination.name)}</option>`).join('')}`;
      root.querySelector('#exp-category').innerHTML = `<option value="">Any experience</option>${categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(titleCase(category))}</option>`).join('')}`;
      if (ctx.query.destinationId) root.querySelector('#exp-destination').value = ctx.query.destinationId;
      if (ctx.query.category) root.querySelector('#exp-category').value = ctx.query.category;
      if (ctx.query.q) root.querySelector('#exp-q').value = ctx.query.q;
      render();
    } catch (error) {
      results.innerHTML = errorState(error, { retryId: 'exp-retry' });
      results.querySelector('#exp-retry')?.addEventListener('click', () => experiencesPage.mount(ctx, root));
    }
  }
};

register('/experiences', experiencesPage);
