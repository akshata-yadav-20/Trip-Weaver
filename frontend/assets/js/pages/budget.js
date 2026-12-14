/* Budget planner: per-trip expenses plus a transparent daily-band estimator */

import { api } from '../lib/api.js';
import { register, replaceQuery } from '../lib/router.js';
import {
  escapeHtml, icon, inr, formatDate, todayIso, refreshIcons, titleCase,
  statusBadge, priceLevelLabel
} from '../lib/utils.js';
import {
  pageHero, errorState, toast, modal, confirmDialog, inlineLoader,
  emptyState, setButtonLoading
} from '../lib/ui.js';
import { spendBar } from '../lib/charts.js';

const CATEGORIES = [
  ['transport', 'Transport'],
  ['accommodation', 'Accommodation'],
  ['food', 'Food'],
  ['activities', 'Activities'],
  ['shopping', 'Shopping'],
  ['health', 'Health'],
  ['misc', 'Miscellaneous']
];

const BANDS = {
  budget: { daily: 2200, stay: 900, food: 650, local: 300, activities: 250, misc: 100, label: 'Budget' },
  mid: { daily: 4400, stay: 2100, food: 1100, local: 550, activities: 450, misc: 200, label: 'Mid-range' },
  comfort: { daily: 8500, stay: 4500, food: 1900, local: 900, activities: 800, misc: 400, label: 'Comfort' }
};

function calculatorMarkup() {
  return `
    <div class="card card-pad" id="budget-calculator">
      <div class="between"><div><span class="eyebrow no-rule">Quick estimator</span><h3>What might this trip cost?</h3></div>${statusBadge('ESTIMATED')}</div>
      <div class="form-grid mt-2">
        <div class="field"><label for="calc-days">Days</label><input class="input" id="calc-days" type="number" min="1" max="30" value="5"></div>
        <div class="field"><label for="calc-travellers">Travellers</label><input class="input" id="calc-travellers" type="number" min="1" max="20" value="2"></div>
        <div class="field"><label for="calc-style">Comfort level</label><select class="select" id="calc-style"><option value="budget">Budget</option><option value="mid" selected>Mid-range</option><option value="comfort">Comfort</option></select></div>
        <div class="field"><label for="calc-transport">Intercity transport (₹, per person)</label><input class="input" id="calc-transport" type="number" min="0" step="100" value="3600"></div>
      </div>
      <div class="budget-bars mt-3" id="calc-bars"></div>
      <div class="summary-grid mt-3" style="grid-template-columns:repeat(3,1fr)">
        <div class="summary-tile"><span class="label">Party total</span><div class="value" id="calc-total">—</div></div>
        <div class="summary-tile"><span class="label">Per person</span><div class="value" id="calc-pp">—</div></div>
        <div class="summary-tile"><span class="label">Per day / person</span><div class="value" id="calc-pd">—</div></div>
      </div>
      <div class="data-note mt-2">${icon('info')} This is arithmetic on published editorial bands, not a quote. Accommodation, transport and entry prices vary by season and availability.</div>
    </div>
  `;
}

function bindCalculator(root) {
  const days = root.querySelector('#calc-days');
  const travellers = root.querySelector('#calc-travellers');
  const style = root.querySelector('#calc-style');
  const transport = root.querySelector('#calc-transport');
  if (!days) return;
  const update = () => {
    const dayCount = Math.max(1, Number(days.value) || 1);
    const people = Math.max(1, Number(travellers.value) || 1);
    const band = BANDS[style.value] || BANDS.mid;
    const intercity = Math.max(0, Number(transport.value) || 0);
    const rows = [
      ['Stay', band.stay * dayCount * people, 'var(--teal)'],
      ['Food', band.food * dayCount * people, 'var(--orange)'],
      ['Local transport', band.local * dayCount * people, 'var(--gold)'],
      ['Activities', band.activities * dayCount * people, '#6b8f9a'],
      ['Miscellaneous', band.misc * dayCount * people, '#8f7a9e'],
      ['Intercity travel', intercity * people, '#2d5b9e']
    ];
    const total = rows.reduce((sum, row) => sum + row[1], 0);
    root.querySelector('#calc-total').textContent = inr(total);
    root.querySelector('#calc-pp').textContent = inr(total / people);
    root.querySelector('#calc-pd').textContent = inr(total / people / dayCount);
    root.querySelector('#calc-bars').innerHTML = rows.map(([label, value, color]) => {
      const percent = total ? Math.round((value / total) * 100) : 0;
      return `<div class="budget-bar"><div class="labels"><span>${label}</span><span><strong>${inr(value)}</strong> · ${percent}%</span></div><div class="bar"><div class="fill" style="width:${percent}%;background:${color}"></div></div></div>`;
    }).join('');
  };
  [days, travellers, style, transport].forEach((field) => field?.addEventListener('input', update));
  style?.addEventListener('change', update);
  update();
}

export const budgetPage = {
  title: 'Budget & expenses — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Money, honestly',
        title: 'A budget you can actually steer.',
        lede: 'Keep planned and actual costs separate, see where the money goes, and test a trip against transparent daily bands. No live prices are implied.',
        actions: `<a class="btn btn-ghost" href="#/trips">${icon('luggage')}My trips</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div id="budget-host">${inlineLoader('Loading your budget…')}</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#budget-host');
    let trips = [];
    let activeId = ctx.query.tripId || '';
    let summary = null;

    const renderEmpty = () => {
      host.innerHTML = `
        <div class="split" style="grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);align-items:start">
          <div>${emptyState({ iconName: 'wallet', title: 'No trips to budget yet', body: 'Create a trip first, then log expenses against it. The quick estimator is still available on the right.', action: { label: 'Plan a trip', href: '#/planner' } })}</div>
          ${calculatorMarkup()}
        </div>
      `;
      refreshIcons(host);
      bindCalculator(host);
    };

    const render = () => {
      if (!trips.length) { renderEmpty(); return; }
      if (!activeId || !trips.some((trip) => trip.id === activeId)) activeId = trips[0].id;
      host.innerHTML = `
        <div class="between" style="flex-wrap:wrap;gap:10px">
          <div class="field" style="min-width:280px">
            <label for="budget-trip">Trip</label>
            <select class="select" id="budget-trip">
              ${trips.map((trip) => `<option value="${escapeHtml(trip.id)}" ${trip.id === activeId ? 'selected' : ''}>${escapeHtml(trip.title)} · ${escapeHtml(formatDate(trip.startDate, 'D MMM YY'))}</option>`).join('')}
            </select>
          </div>
          <div class="row"><a class="btn btn-sm btn-ghost" href="#/itinerary/${encodeURIComponent(activeId)}?tab=budget">${icon('map')}Open itinerary</a><span class="tiny muted">${icon('shield-check')} Estimates and manual entries only</span></div>
        </div>
        <div id="budget-summary" class="mt-3">${inlineLoader('Loading expenses…')}</div>
        <div class="grid-2 mt-4" style="align-items:start">
          ${calculatorMarkup()}
          <div class="stack">
            <div class="note-panel"><h4>What belongs in “actual”?</h4><p>Only money you have really spent. A hotel quote is not an actual. A deposit is. Keeping the distinction honest stops a plan from looking cheaper than the trip.</p></div>
            <div class="card card-pad">
              <h3>Three budgets, not one</h3>
              <div class="prose small mt-1"><p><strong>Committed</strong> is what you have paid or must pay. <strong>Estimated</strong> is the plan. <strong>Remaining</strong> is the gap. If the gap is negative, the plan needs a decision — not a new spreadsheet.</p></div>
            </div>
          </div>
        </div>
      `;
      refreshIcons(host);
      bindCalculator(host);
      host.querySelector('#budget-trip')?.addEventListener('change', (event) => {
        activeId = event.target.value;
        replaceQuery({ tripId: activeId });
        loadSummary();
      });
      loadSummary();
    };

    const loadSummary = async () => {
      const panel = host.querySelector('#budget-summary');
      if (!panel) return;
      panel.innerHTML = inlineLoader('Loading expenses…');
      try {
        summary = await api.get(`/trips/${encodeURIComponent(activeId)}/budget`);
        panel.innerHTML = `
          <div class="summary-grid">
            <div class="summary-tile"><span class="label">Budget</span><div class="value">${summary.budget ? inr(summary.budget) : '—'}</div></div>
            <div class="summary-tile"><span class="label">Estimated</span><div class="value">${inr(summary.estimated)}</div></div>
            <div class="summary-tile"><span class="label">Actual</span><div class="value">${inr(summary.actual)}</div></div>
            <div class="summary-tile"><span class="label">Remaining</span><div class="value" style="color:${summary.remaining !== null && summary.remaining < 0 ? 'var(--danger)' : 'inherit'}">${summary.remaining === null ? '—' : inr(summary.remaining)}</div></div>
          </div>
          <div class="split mt-3" style="grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);align-items:start">
            <div class="card card-pad">
              <div class="between"><h3>Planned vs actual</h3><button type="button" class="btn btn-sm btn-primary" id="budget-add-expense">${icon('plus')}Add expense</button></div>
              <div class="chart-box mt-2" style="height:250px"><canvas id="budget-chart" aria-label="Estimated versus actual expenses by category"></canvas></div>
              <div class="mt-3">
                ${(summary.expenses || []).length ? summary.expenses.map((expense) => `
                  <div class="expense-row">
                    <span class="icon-disc sm">${icon(expense.kind === 'estimated' ? 'calculator' : 'receipt')}</span>
                    <div><div class="desc">${escapeHtml(expense.description)}</div><div class="meta">${escapeHtml(titleCase(expense.category))} · ${escapeHtml(formatDate(expense.date || expense.expenseDate, 'D MMM YYYY'))}</div></div>
                    <span class="expense-amount">${inr(expense.amount)}</span>
                    <button type="button" class="icon-btn" data-budget-delete="${escapeHtml(expense.id)}" aria-label="Delete expense">${icon('trash-2')}</button>
                  </div>
                `).join('') : '<p class="muted small">No expense entries for this trip yet.</p>'}
              </div>
            </div>
            <aside class="stack">
              <div class="card budget-card">
                <div class="between"><span class="eyebrow no-rule">Utilisation</span>${statusBadge('ESTIMATED')}</div>
                <div class="budget-total">${summary.utilisation === null ? '—' : `${summary.utilisation}%`}</div>
                <p class="tiny muted">of the ${summary.budget ? inr(summary.budget) : 'unset'} trip budget committed</p>
                <div class="budget-bars mt-2">
                  ${(summary.byCategory || []).map((row) => {
                    const total = row.estimated + row.actual;
                    const width = summary.committed ? Math.round((total / summary.committed) * 100) : 0;
                    return `<div class="budget-bar"><div class="labels"><span>${escapeHtml(titleCase(row.category))}</span><span>${inr(total)}</span></div><div class="bar"><div class="fill" style="width:${width}%"></div></div></div>`;
                  }).join('')}
                </div>
                <div class="summary-grid mt-3" style="grid-template-columns:1fr 1fr">
                  <div class="summary-tile"><span class="label">Per traveller</span><div class="value sm">${inr(summary.perTraveller)}</div></div>
                  <div class="summary-tile"><span class="label">Per day</span><div class="value sm">${inr(summary.perDay)}</div></div>
                </div>
              </div>
              <div class="data-note">${icon('info')} ${escapeHtml(summary.note || '')}</div>
              <a class="btn btn-ghost btn-block" href="#/itinerary/${encodeURIComponent(activeId)}?tab=packing">${icon('list-checks')}Packing for this trip</a>
            </aside>
          </div>
        `;
        refreshIcons(panel);
        if (window.Chart) spendBar(panel.querySelector('#budget-chart'), summary.chart.labels.map(titleCase), summary.chart.estimated, summary.chart.actual);
        panel.querySelector('#budget-add-expense')?.addEventListener('click', () => openExpense());
        panel.addEventListener('click', async (event) => {
          const remove = event.target.closest('[data-budget-delete]');
          if (!remove) return;
          const confirmed = await confirmDialog({ title: 'Delete this expense?', message: 'The totals will be recalculated.', confirmLabel: 'Delete', danger: true });
          if (!confirmed) return;
          try { await api.delete(`/expenses/${encodeURIComponent(remove.dataset.budgetDelete)}`); toast('Expense deleted.', { type: 'success' }); loadSummary(); }
          catch (error) { toast(error.message, { type: 'error' }); }
        });
      } catch (error) {
        panel.innerHTML = errorState(error, { retryId: 'budget-summary-retry' });
        panel.querySelector('#budget-summary-retry')?.addEventListener('click', loadSummary);
      }
    };

    const openExpense = () => {
      const instance = modal({
        title: 'Add an expense',
        size: 'sm',
        body: `
          <form id="budget-expense-form" class="stack-sm">
            <div class="field"><label for="budget-exp-desc">Description</label><input class="input" id="budget-exp-desc" name="description" required maxlength="160" placeholder="e.g. Train deposit"></div>
            <div class="form-grid">
              <div class="field"><label for="budget-exp-amount">Amount (₹)</label><input class="input" id="budget-exp-amount" name="amount" type="number" min="1" step="1" required></div>
              <div class="field"><label for="budget-exp-category">Category</label><select class="select" id="budget-exp-category" name="category">${CATEGORIES.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select></div>
              <div class="field"><label for="budget-exp-date">Date</label><input class="input" id="budget-exp-date" name="expenseDate" type="date" value="${todayIso()}" required></div>
              <div class="field"><label for="budget-exp-kind">Type</label><select class="select" id="budget-exp-kind" name="kind"><option value="actual">Actual spend</option><option value="estimated">Estimated</option></select></div>
            </div>
            <div class="form-error" id="budget-exp-error" role="alert"></div>
          </form>
        `,
        footer: `<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="budget-save-expense">${icon('plus')}Add expense</button>`,
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#budget-save-expense')?.addEventListener('click', async () => {
            const form = dialog.querySelector('#budget-expense-form');
            const error = dialog.querySelector('#budget-exp-error');
            error.textContent = '';
            const data = Object.fromEntries(new FormData(form).entries());
            if (!data.description.trim() || !(Number(data.amount) > 0)) { error.textContent = 'A description and an amount above zero are required.'; return; }
            const button = dialog.querySelector('#budget-save-expense');
            setButtonLoading(button, true);
            try {
              await api.post(`/trips/${encodeURIComponent(activeId)}/expenses`, {
                description: data.description.trim(),
                amount: Number(data.amount),
                category: data.category,
                expenseDate: data.expenseDate,
                kind: data.kind
              });
              instance.close();
              toast('Expense logged.', { type: 'success' });
              loadSummary();
            } catch (requestError) { error.textContent = requestError.message; setButtonLoading(button, false); }
          });
        }
      });
    };

    try {
      trips = await api.get('/itineraries');
      render();
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'budget-retry' });
      host.querySelector('#budget-retry')?.addEventListener('click', () => { host.innerHTML = inlineLoader('Retrying…'); budgetPage.mount(ctx, root); });
    }
  }
};

register('/budget', budgetPage, { auth: true });
