/* AI trip planner with validated drafts and an always-available rule-based fallback */

import { api } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate } from '../lib/router.js';
import { escapeHtml, icon, inr, formatDate, formatDateShort, addDaysIso, todayIso, daysBetweenInclusive, refreshIcons, statusBadge, timeLabel, titleCase, categoryName, imageFallback } from '../lib/utils.js';
import { pageHero, errorState, toast, inlineLoader, setButtonLoading, modal, statusLegend } from '../lib/ui.js';
import { createComboMarkup, attachCombo, comboValue } from '../lib/combo.js';

const EXAMPLES = [
  'Four slow days in Rishikesh for two, mostly cafes and river walks, under ₹30,000.',
  'A week in Kerala in January for a couple who love food and backwaters.',
  'Three-day heritage weekend from Delhi with my parents, comfortable trains and no rushing.',
  'Monsoon trip to Meghalaya for four friends who can handle rain and long drives.',
  'First solo trip to Hampi, budget stays, history and sunrise photography.'
];

const SLOT_LABEL = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' };

function plannerHero() {
  return `
    <div class="container">
      <div class="planner-hero">
        <span class="eyebrow">TripWeaver AI</span>
        <h1>Describe the trip. Get a draft you can pull apart.</h1>
        <p>Tell us who is going, how long you have, what you love and what you can spend. The planner returns realistic days, curated places and an estimated budget. If Gemini is unavailable, the deterministic planner takes over and says so.</p>
        <form id="planner-form" class="prompt-box">
          <label class="sr-only" for="planner-prompt">Describe your trip</label>
          <textarea class="textarea" id="planner-prompt" name="prompt" placeholder="e.g. Five days in Udaipur for two, slow pace, forts and local food, mid-range budget…">${escapeHtml('')}</textarea>
          <div class="prompt-examples">
            ${EXAMPLES.map((example, index) => `<button type="button" class="prompt-example" data-example="${index}">${escapeHtml(example.length > 56 ? `${example.slice(0, 53)}…` : example)}</button>`).join('')}
          </div>
          <div class="prompt-options mt-3">
            <div class="field"><label for="planner-days">Days</label><input class="input" id="planner-days" name="days" type="number" min="1" max="10" value="4"></div>
            <div class="field"><label for="planner-travellers">Travellers</label><input class="input" id="planner-travellers" name="travellers" type="number" min="1" max="12" value="2"></div>
            <div class="field"><label for="planner-budget">Budget style</label><select class="select" id="planner-budget" name="budgetLevel"><option value="budget">Budget</option><option value="mid" selected>Mid-range</option><option value="comfort">Comfort</option></select></div>
            <div class="field"><label for="planner-start">Start date</label><input class="input" id="planner-start" name="startDate" type="date" value="${addDaysIso(todayIso(), 21)}" min="${todayIso()}"></div>
            <div class="field"><label for="planner-origin">Starting from <span class="optional">optional</span></label><select class="select" id="planner-origin" name="originId"><option value="">Not specified</option></select></div>
          </div>
          <div class="between mt-3" style="gap:14px;align-items:center;flex-wrap:wrap">
            <p class="tiny" style="color:rgba(255,255,255,.5);max-width:520px">Drafts are planning tools. They never include invented live availability. Gemini output is validated against a strict schema; prices remain estimates.</p>
            <button class="btn btn-white btn-lg" type="submit">${icon('wand-sparkles')}Draft my trip</button>
          </div>
          <div id="planner-status-note" class="mt-2 tiny" style="color:rgba(255,255,255,.45)"></div>
        </form>
      </div>
    </div>
  `;
}

function planDayCard(day, index) {
  return `
    <article class="day-card">
      <div class="day-head">
        <span class="day-num">${String(day.dayNumber || index + 1).padStart(2, '0')}</span>
        <div>
          <h3>${escapeHtml(day.title || `Day ${index + 1}`)}</h3>
          <p>${escapeHtml(day.summary || '')}</p>
        </div>
        <span class="date-chip">${escapeHtml(formatDate(day.date, 'ddd, D MMM'))}</span>
      </div>
      <div class="activity-list">
        ${(day.activities || []).map((activity) => `
          <div class="activity">
            <div class="activity-time">${escapeHtml(activity.startTime || '')}<span>${escapeHtml(SLOT_LABEL[activity.timeSlot] || activity.timeSlot || '')}</span></div>
            <div>
              <h4>${escapeHtml(activity.title)}</h4>
              <p>${escapeHtml(activity.description || '')}</p>
              <div class="activity-tag">
                <span class="tag tiny">${escapeHtml(titleCase(activity.category || 'activity'))}</span>
                ${activity.durationMin ? `<span class="tag tiny">${Math.round(activity.durationMin / 60 * 10) / 10}h</span>` : ''}
                ${activity.estCost ? `<span class="tag outline tiny">${inr(activity.estCost)} est.</span>` : ''}
                ${statusBadge(activity.dataStatus || 'CURATED')}
              </div>
            </div>
            <span></span>
          </div>
        `).join('') || '<p class="muted small" style="padding:16px 20px">No activities in this draft day.</p>'}
      </div>
    </article>
  `;
}

function budgetPanel(budget, days) {
  const rows = [
    ['Transport', budget.transport, 'var(--teal)'],
    ['Stay', budget.stay, 'var(--orange)'],
    ['Food', budget.food, 'var(--gold)'],
    ['Activities', budget.activities, '#6b8f9a'],
    ['Local transport', budget.localTransport, '#8f7a9e'],
    ['Miscellaneous', budget.misc, '#6a7a80']
  ];
  return `
    <div class="card budget-card">
      <div class="between"><span class="eyebrow no-rule">Estimated budget</span>${statusBadge('ESTIMATED')}</div>
      <div class="budget-total mt-2">${inr(budget.total)}</div>
      <p class="tiny muted">For ${budget.travellers} ${budget.travellers === 1 ? 'traveller' : 'travellers'} · ${budget.days} days · about ${inr(budget.perPersonPerDay)} per person per day</p>
      <div class="budget-bars">
        ${rows.filter(([, value]) => Number(value) > 0).map(([label, value, color]) => {
          const percent = budget.total ? Math.round((Number(value) / budget.total) * 100) : 0;
          return `<div class="budget-bar"><div class="labels"><span>${label}</span><span>${inr(value)} · ${percent}%</span></div><div class="bar"><div class="fill" style="width:${percent}%;background:${color}"></div></div></div>`;
        }).join('')}
      </div>
      <div class="data-note mt-3">${icon('info')} ${escapeHtml(budget.basis || 'Indicative band from curated daily budgets.')}</div>
    </div>
  `;
}

function renderPlan(data, host) {
  const plan = data.plan;
  const source = data.source || plan.source || 'RULE_BASED';
  host.innerHTML = `
    <div class="plan-header">
      <div>
        <div class="route-badges">
          ${statusBadge(source === 'GEMINI' ? 'GEMINI' : 'RULE_BASED')}
          ${statusBadge('DEMO', 'Draft content')}
          ${statusBadge('ESTIMATED')}
        </div>
        <h1>${escapeHtml(plan.title)}</h1>
        <p class="lede" style="font-size:.95rem;margin-top:6px">${escapeHtml(plan.summary)}</p>
        <div class="route-meta mt-2 small muted">
          <span>${icon('map-pin')} ${escapeHtml(plan.destinationName)}, ${escapeHtml(plan.stateName)}</span>
          <span>${icon('calendar')} ${escapeHtml(formatDate(plan.startDate, 'D MMM YYYY'))} · ${plan.durationDays} days</span>
          <span>${icon('users')} ${plan.travellers} travellers</span>
          <span>${icon('gauge')} ${escapeHtml(titleCase(plan.budgetLevel || 'mid'))} style</span>
        </div>
      </div>
      <div class="stack-sm" style="min-width:200px">
        <button type="button" class="btn btn-primary btn-block" id="save-plan">${icon('save')}Save to My Trips</button>
        <button type="button" class="btn btn-ghost btn-block" id="print-plan">${icon('printer')}Print / PDF</button>
        <button type="button" class="btn btn-ghost btn-block" id="plan-again">${icon('rotate-cw')}Start over</button>
      </div>
    </div>

    ${source === 'RULE_BASED' ? `<div class="data-note warn mt-3">${icon('info')} ${escapeHtml(data.fallbackReason || 'The deterministic offline planner generated this draft from curated content.')}</div>` : `<div class="data-note mt-3">${icon('sparkles')} Gemini drafted this plan and the backend validated its structure. Facts, prices and timings are still estimates — not live inventory.</div>`}

    <div class="split mt-4" style="grid-template-columns:minmax(0,1.55fr) minmax(0,.75fr);align-items:start">
      <div class="stack-lg">
        <div class="stack">
          ${(plan.days || []).map(planDayCard).join('')}
        </div>
        ${plan.tips?.length ? `
          <div class="card card-pad">
            <h3>${icon('lightbulb')} Practical notes</h3>
            <div class="prose mt-2"><ul>${plan.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}</ul></div>
          </div>
        ` : ''}
        ${plan.alternatives?.length ? `
          <div>
            <span class="eyebrow">If you change your mind</span>
            <div class="grid-2 mt-2">
              ${plan.alternatives.map((alternative) => `
                <a class="card card-hover" href="#/destination/${encodeURIComponent(alternative.destinationId)}" style="overflow:hidden">
                  <img src="${escapeHtml(imageFallback(alternative.heroImage))}" alt="${escapeHtml(alternative.name)}" loading="lazy" style="width:100%;height:150px;object-fit:cover">
                  <div style="padding:14px">
                    <h3 style="font-size:1rem">${escapeHtml(alternative.name)}</h3>
                    <p class="small muted">${escapeHtml(alternative.stateName)} · ${escapeHtml(alternative.reason || '')}</p>
                    <span class="btn-link small mt-1">Open the guide ${icon('arrow-right')}</span>
                  </div>
                </a>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
      <aside class="sticky stack">
        ${budgetPanel(plan.budget, plan.durationDays)}
        <div class="card card-pad">
          <div class="between"><span class="eyebrow no-rule">Journey to get there</span>${plan.transport ? statusBadge(plan.transport.dataStatus || 'DEMO') : statusBadge('ESTIMATED')}</div>
          ${plan.transport ? `
            <p class="small mt-2"><strong>${escapeHtml(plan.transport.mode)}</strong> · ${inr(plan.transport.fare)} est. pp · ${Math.floor(plan.transport.durationMin / 60)}h ${plan.transport.durationMin % 60}m</p>
            <p class="tiny muted mt-1">${escapeHtml(plan.transport.note || '')}</p>
            <a class="btn-link small mt-2" href="#/routes?origin=${encodeURIComponent(plan.originCity || '')}&destination=${encodeURIComponent(plan.destinationId)}">Compare journeys ${icon('arrow-right')}</a>
          ` : `<p class="small muted mt-2">No intercity corridor was inferred. Add your starting city and regenerate, or open journey comparison.</p>`}
        </div>
        <div class="card card-pad">
          <span class="eyebrow no-rule">Why this destination</span>
          <p class="small mt-2">${escapeHtml(plan.whyThisDestination || '')}</p>
          <p class="tiny muted mt-2">Best time: ${escapeHtml(plan.bestTime || 'Check locally')}</p>
          <div class="chip-group mt-2">${(plan.tags || []).map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join('')}</div>
        </div>
        ${plan.packingHighlights?.length ? `
          <div class="card card-pad">
            <div class="between"><span class="eyebrow no-rule">Pack this</span><a class="btn-link tiny" href="#/packing">Full list</a></div>
            <div class="chip-group mt-2">${plan.packingHighlights.slice(0, 8).map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join('')}</div>
          </div>
        ` : ''}
        ${plan.warnings?.length ? `
          <div class="data-note warn">
            ${icon('alert-triangle')}
            <span>${plan.warnings.map(escapeHtml).join(' ')}</span>
          </div>
        ` : ''}
        <div class="note-panel">
          <h4>What happens when you save</h4>
          <p>The draft becomes an editable itinerary in My Trips. You can change days, add costs, invite a group, export a calendar file and print it. Nothing is booked.</p>
        </div>
      </aside>
    </div>
  `;
  refreshIcons(host);
  return plan;
}

async function savePlan(plan, source) {
  if (!store.isAuthed) {
    toast('Sign in to save this draft to your trips.', { type: 'info', action: { label: 'Sign in', onClick: () => navigate(`/login?next=${encodeURIComponent('/planner')}`) } });
    return null;
  }
  const days = (plan.days || []).map((day, index) => ({
    title: day.title || `Day ${index + 1}`,
    date: day.date,
    notes: day.summary || '',
    activities: (day.activities || []).map((activity) => ({
      timeSlot: activity.timeSlot,
      startTime: activity.startTime,
      title: activity.title,
      description: activity.description,
      category: activity.category,
      durationMin: activity.durationMin,
      estCost: activity.estCost,
      lat: activity.lat,
      lng: activity.lng,
      source: source === 'GEMINI' ? 'GEMINI_DRAFT' : 'RULE_BASED_DRAFT'
    }))
  }));
  try {
    const itinerary = await api.post('/itineraries', {
      title: plan.title,
      destinationId: plan.destinationId,
      originCity: plan.originCity || null,
      startDate: plan.startDate,
      endDate: addDaysIso(plan.startDate, Math.max(0, plan.durationDays - 1)),
      travellers: plan.travellers,
      budget: plan.budget?.total || 0,
      status: 'planning',
      dataSource: source,
      notes: `${plan.summary}\n\nGenerated draft. ${plan.disclaimer || ''}`,
      days
    });
    return itinerary;
  } catch (error) {
    toast(error.message, { type: 'error' });
    return null;
  }
}

export const plannerPage = {
  title: 'AI trip planner — TripWeaver',
  async render(ctx) {
    return `
      <section class="section-tight">
        ${plannerHero()}
      </section>
      <div class="container" id="planner-host">
        <div class="split" style="align-items:start;gap:24px">
          <div class="card card-pad">
            <span class="eyebrow">How it works</span>
            <h3 class="mt-1">A draft, not a promise</h3>
            <div class="prose small mt-2">
              <p>1. The parser extracts destination, days, travellers, interests and budget signals from your request.</p>
              <p>2. A deterministic draft is built first from curated content, with realistic pacing and an estimated budget.</p>
              <p>3. If Gemini is configured, it improves the draft. Every field is validated and sanitised; invalid output is discarded.</p>
              <p>4. You edit the result in My Trips. Nothing is booked and no live availability is implied.</p>
            </div>
          </div>
          <div>${statusLegend()}</div>
        </div>
        <div class="section-head mt-4"><div><span class="eyebrow">Session notes</span><h2>What this planner will not do</h2><p>No live fares, no seat availability, no hotel inventory, no invented train or flight numbers. Those need an official provider or a licensed partner.</p></div></div>
      </div>
    `;
  },

  async mount(ctx, root) {
    const form = root.querySelector('#planner-form');
    const host = root.querySelector('#planner-host');
    const statusNote = root.querySelector('#planner-status-note');
    const prompt = form.querySelector('#planner-prompt');
    let destinations = [];
    let lastResult = null;

    try {
      const [status, destinationData, cityData] = await Promise.all([
        api.get('/ai/status', { auth: false }),
        api.get('/destinations?limit=48', { auth: false }),
        api.get('/routes/cities', { auth: false })
      ]);
      destinations = destinationData.items || [];
      const cities = cityData.items || [];
      const origin = form.querySelector('#planner-origin');
      origin.innerHTML = `<option value="">Not specified</option>${cities.map((city) => `<option value="${escapeHtml(city.id)}">${escapeHtml(city.name)} · ${escapeHtml(titleCase(city.stateId))}</option>`).join('')}`;
      statusNote.innerHTML = `${icon(status.configured ? 'sparkles' : 'cpu')} ${escapeHtml(status.note || '')}`;
      refreshIcons(statusNote);
    } catch (error) {
      statusNote.textContent = 'Planner status could not be loaded. The offline planner may still work.';
    }

    if (ctx.query.destination) {
      const destination = destinations.find((item) => item.id === ctx.query.destination);
      if (destination) {
        prompt.value = `Plan a ${ctx.query.days || 4}-day ${destination.name} trip for ${ctx.query.travellers || 2}, covering local food, signature sights and a relaxed pace.`;
      }
    }
    if (ctx.query.prompt) prompt.value = ctx.query.prompt;

    form.querySelectorAll('[data-example]').forEach((button) => button.addEventListener('click', () => {
      prompt.value = EXAMPLES[Number(button.dataset.example)];
      prompt.focus();
    }));

    const setBusy = (busy) => {
      const button = form.querySelector('button[type="submit"]');
      setButtonLoading(button, busy);
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const text = prompt.value.trim();
      if (text.length < 8) { toast('Describe the trip in a little more detail (at least 8 characters).', { type: 'warning' }); prompt.focus(); return; }
      setBusy(true);
      host.innerHTML = `<div class="loading-page"><span class="spinner"></span><h2>Weaving the draft</h2><p class="muted">Reading the request, selecting a destination and pacing the days…</p></div>`;
      host.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        const data = await api.post('/ai/plan', {
          prompt: text,
          days: Number(form.querySelector('#planner-days').value) || undefined,
          travellers: Number(form.querySelector('#planner-travellers').value) || undefined,
          budgetLevel: form.querySelector('#planner-budget').value,
          originId: form.querySelector('#planner-origin').value || undefined,
          startDate: form.querySelector('#planner-start').value || undefined
        }, { auth: false, timeout: 30000 });
        lastResult = data;
        const plan = renderPlan(data, host);
        host.querySelector('#save-plan')?.addEventListener('click', async () => {
          const saved = await savePlan(plan, data.source);
          if (saved) {
            toast('Draft saved to My Trips.', { type: 'success' });
            navigate(`/itinerary/${saved.id}`);
          }
        });
        host.querySelector('#print-plan')?.addEventListener('click', () => window.print());
        host.querySelector('#plan-again')?.addEventListener('click', () => {
          host.innerHTML = '';
          form.scrollIntoView({ behavior: 'smooth', block: 'center' });
          prompt.focus();
        });
        if (!store.isAuthed) {
          const notice = document.createElement('div');
          notice.className = 'data-note mt-3';
          notice.style.margin = '18px auto 0';
          notice.innerHTML = `${icon('user-round')} Sign in to save this draft, edit it day by day and share it with your group. <a class="btn-link" href="#/login?next=%2Fplanner">Sign in</a>`;
          host.prepend(notice);
          refreshIcons(notice);
        }
      } catch (error) {
        host.innerHTML = errorState(error, { retryId: 'planner-retry' });
        host.querySelector('#planner-retry')?.addEventListener('click', () => form.requestSubmit());
      } finally {
        setBusy(false);
      }
    });
  }
};

register('/planner', plannerPage);
