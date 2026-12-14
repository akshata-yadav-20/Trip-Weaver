/* Festival calendar with honest date-confidence labels */

import { api } from '../lib/api.js';
import { register, replaceQuery } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons, titleCase } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, statusLegend } from '../lib/ui.js';
import { festivalCard } from '../components/cards.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const festivalsPage = {
  title: 'Festivals — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'The Indian calendar',
        title: 'Travel with the festival, not just to the city.',
        lede: 'Fixed national holidays, lunar festival windows and seasonal gatherings — each labelled with how certain the date really is. We never pass a generic date off as confirmed.',
        actions: `<a class="btn btn-ghost" href="#/safety">${icon('shield-check')}Festival safety</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card card-pad">
            <div class="filter-bar" style="grid-template-columns:1fr 1fr 1.2fr">
              <div class="field"><label for="fest-month">Month</label><select class="select" id="fest-month"><option value="">Any month</option>${MONTHS.map((month, index) => `<option value="${index + 1}">${month}</option>`).join('')}</select></div>
              <div class="field"><label for="fest-category">Type</label><select class="select" id="fest-category"><option value="">All festivals</option></select></div>
              <div class="field"><label for="fest-q">Search</label><input class="input" id="fest-q" type="search" placeholder="Festival, state or city"></div>
            </div>
            <p class="tiny muted mt-2">${icon('calendar-days')} A coloured badge means fixed. A window badge means the date follows a lunar or seasonal calendar and must be confirmed with the official organiser.</p>
          </div>
          <div class="between mt-3"><div class="results-count" id="fest-count">${inlineLoader('Loading the festival calendar…')}</div>${statusLegend({ compact: true })}</div>
          <div id="fest-results"></div>
          <div class="data-note mt-4" id="fest-note"></div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const monthField = root.querySelector('#fest-month');
    const categoryField = root.querySelector('#fest-category');
    const search = root.querySelector('#fest-q');
    const results = root.querySelector('#fest-results');
    const count = root.querySelector('#fest-count');
    const note = root.querySelector('#fest-note');
    let festivals = [];
    let categories = [];

    const render = () => {
      const month = Number(monthField.value) || 0;
      const category = categoryField.value;
      const q = search.value.trim().toLowerCase();
      let rows = festivals;
      if (month) rows = rows.filter((festival) => Number(festival.month) === month);
      if (category) rows = rows.filter((festival) => festival.category === category);
      if (q) rows = rows.filter((festival) => [festival.name, festival.scope, festival.description, festival.window].join(' ').toLowerCase().includes(q));
      count.innerHTML = `<strong>${rows.length}</strong> ${rows.length === 1 ? 'festival' : 'festivals'}${month ? ` in ${MONTHS[month - 1]}` : ''}`;
      if (!rows.length) {
        results.innerHTML = emptyState({ iconName: 'calendar-days', title: 'No festivals in this view', body: 'Try another month or clear the search. Lunar festival dates are published as windows, not single days.' });
        return;
      }
      results.innerHTML = `<div class="grid-3">${rows.map((festival) => festivalCard(festival)).join('')}</div>`;
      refreshIcons(results);
      replaceQuery({ month: month || '', category, q });
    };

    [monthField, categoryField].forEach((field) => field.addEventListener('change', render));
    search.addEventListener('input', render);

    try {
      const data = await api.get('/festivals', { auth: false });
      festivals = data.items || [];
      categories = data.categories || [];
      categoryField.innerHTML = `<option value="">All festivals</option>${categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(titleCase(category))}</option>`).join('')}`;
      if (ctx.query.month) monthField.value = ctx.query.month;
      if (ctx.query.category) categoryField.value = ctx.query.category;
      if (ctx.query.q) search.value = ctx.query.q;
      note.innerHTML = `${icon('info')} ${escapeHtml(data.note || 'Confirm all festival dates with the official organiser before booking travel.')}`;
      render();
    } catch (error) {
      count.textContent = '';
      results.innerHTML = errorState(error, { retryId: 'fest-retry' });
      results.querySelector('#fest-retry')?.addEventListener('click', () => festivalsPage.mount(ctx, root));
    }
  }
};

register('/festivals', festivalsPage);
