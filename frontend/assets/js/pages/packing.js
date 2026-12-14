/* Packing lists: season-aware generated checklists */

import { api } from '../lib/api.js';
import { register, navigate } from '../lib/router.js';
import {
  escapeHtml, icon, refreshIcons, formatDateShort, titleCase
} from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast, modal, setButtonLoading } from '../lib/ui.js';

export const packingPage = {
  title: 'Packing lists — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Pack for the terrain',
        title: 'Season-aware checklists you can tick off.',
        lede: 'Lists are built from destination category and trip type — mountains need layers, monsoon needs dry bags, temples need covered shoulders. Tick items as you pack.',
        actions: `<a class="btn btn-ghost" href="#/trips">${icon('luggage')}My trips</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div id="packing-host">${inlineLoader('Loading your lists…')}</div>
          <div class="section-head mt-4">
            <div><span class="eyebrow">Template library</span><h2>What to pack by region</h2><p>Defaults used when generating a list for a destination.</p></div>
          </div>
          <div id="templates-host"></div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#packing-host');
    const templatesHost = root.querySelector('#templates-host');

    const renderLists = (lists) => {
      if (!lists.length) {
        host.innerHTML = emptyState({ iconName: 'list-checks', title: 'No packing lists yet', body: 'Generate one from a trip or a destination below.', action: { label: 'Generate a list', href: '#/trips' } });
        return;
      }
      host.innerHTML = `<div class="grid-3">${lists.map((list) => `
        <article class="card packing-card card-hover">
          <div class="between">
            <div>
              <h3>${escapeHtml(list.name)}</h3>
              <p class="tiny muted">${list.destinationId ? list.destinationId : 'No destination set'} · ${escapeHtml(titleCase(list.season || 'any season'))}</p>
            </div>
            <div class="progress-ring" style="--p:${list.progress}" title="${list.progress}% packed"><span>${list.progress}%</span></div>
          </div>
          <div class="row small mt-1 muted">${list.packedCount} of ${list.itemCount} packed</div>
          <div class="checklist mt-2">
            ${(list.items || []).slice(0, 6).map((item) => `
              <div class="check-item ${item.isPacked ? 'done' : ''}" style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--border)">
                <input type="checkbox" ${item.isPacked ? 'checked' : ''} disabled>
                <span style="flex:1">${escapeHtml(item.label)}</span>
                <span class="tiny muted">×${item.quantity}</span>
              </div>
            `).join('')}
            ${list.itemCount > 6 ? `<div class="muted small" style="padding-top:4px">+${list.itemCount - 6} more</div>` : ''}
          </div>
          <div class="row" style="gap:6px">
            <a class="btn btn-sm btn-soft" href="#/itinerary/${encodeURIComponent(list.itineraryId || '')}?tab=packing">${icon('map')}Trip itinerary</a>
            <button type="button" class="btn btn-sm btn-ghost" data-open-list="${escapeHtml(list.id)}">${icon('list-checks')}Open</button>
          </div>
        </article>
      `).join('')}</div>`;
      refreshIcons(host);
    };

    const renderTemplates = (templates) => {
      templatesHost.innerHTML = `
        <div class="grid-3">${Object.entries(templates).map(([key, labels]) => `
          <article class="card card-pad">
            <span class="tag teal">${escapeHtml(titleCase(key))}</span>
            <p class="small muted mt-1">${escapeHtml((labels || []).slice(0, 8).join(' · '))}${labels.length > 8 ? ' …' : ''}</p>
          </article>
        `).join('')}</div>
      `;
      refreshIcons(templatesHost);
    };

    try {
      const [lists, templates] = await Promise.all([
        api.get('/packing/lists'),
        api.get('/packing/templates')
      ]);
      renderLists(Array.isArray(lists) ? lists : lists.items || []);
      renderTemplates(templates.templates || {});
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'packing-retry' });
      host.querySelector('#packing-retry')?.addEventListener('click', () => packingPage.mount(ctx, root));
    }

    host.addEventListener('click', async (event) => {
      const open = event.target.closest('[data-open-list]');
      if (!open) return;
      try {
        const list = await api.get(`/packing/lists/${encodeURIComponent(open.dataset.openList)}`);
        modal({
          title: list.name,
          size: 'sm',
          body: `
            <div class="stack-sm">
              <div class="progress-ring" style="--p:${list.progress}" title="${list.progress}% packed"><span>${list.progress}%</span></div>
              <p class="small muted">${list.packedCount} of ${list.itemCount} items packed</p>
              <div class="checklist mt-2" style="max-height:300px;overflow:auto">
                ${(list.items || []).map((item) => `
                  <div class="check-item ${item.isPacked ? 'done' : ''}" style="display:flex;align-items:center;gap:10px;padding:4px 0">
                    <input type="checkbox" ${item.isPacked ? 'checked' : ''} disabled><span style="flex:1">${escapeHtml(item.label)}</span><span class="tiny muted">×${item.quantity}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `,
          footer: `
            <button type="button" class="btn btn-ghost" data-modal-close>Close</button>
            ${list.itineraryId ? `<button type="button" class="btn btn-primary" data-open-itinerary>${icon('arrow-right')}Open itinerary</button>` : ''}
          `,
          onMount: (dialog, close) => {
            dialog.querySelector('[data-modal-close]')?.addEventListener('click', close);
            dialog.querySelector('[data-open-itinerary]')?.addEventListener('click', () => {
              close();
              navigate(`/itinerary/${encodeURIComponent(list.itineraryId)}?tab=packing`);
            });
          }
        });
      } catch (error) { toast(error.message, { type: 'error' }); }
    });
  }
};

register('/packing', packingPage, { auth: true });
