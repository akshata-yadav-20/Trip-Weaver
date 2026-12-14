/* AI travel assistant chat */

import { api } from '../lib/api.js';
import { register } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, toast } from '../lib/ui.js';

export const assistantPage = {
  title: 'Travel assistant — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Ask anything',
        title: 'Trip planning, without invented facts.',
        lede: 'The assistant drafts itinerary ideas, explains what labels mean and points you to live tools. It never invents prices, schedules, availability or hotel names.',
        actions: `<a class="btn btn-ghost" href="#/planner">${icon('wand-sparkles')}AI planner</a><a class="btn btn-ghost" href="#/routes">${icon('route')}Compare journeys</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="split mt-3" style="grid-template-columns:minmax(0,1fr) minmax(0,420px);align-items:start">
            <div class="card card-pad stack">
              <div class="chat-shell" id="chat-shell" style="height:420px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-md);padding:16px;background:var(--surface-1)">
                <div class="chat-msg assistant">
                  <span class="icon-disc sm">${icon('sparkles')}</span>
                  <div>
                    <strong>TripWeaver assistant</strong>
                    <p class="small mt-1">Hi — I can help you shape a trip, explain how we label data, or point you to the right tool. Try “four days in Jaipur under ₹30,000” or “what does ESTIMATED mean?”</p>
                  </div>
                </div>
              </div>
              <form id="chat-form" class="chat-input-row mt-2">
                <input class="input" id="chat-input" type="text" placeholder="Ask about routes, packing, budget or safety…" autocomplete="off">
                <button class="btn btn-primary" type="submit">${icon('send')}Ask</button>
              </form>
              <div class="grid-3 mt-3">
                <button type="button" class="btn btn-sm btn-soft btn-block prompt-chip" data-prompt="4 days in Jaipur under ₹30,000">${icon('compass')}Jaipur on a budget</button>
                <button type="button" class="btn btn-sm btn-soft btn-block prompt-chip" data-prompt="What does ESTIMATED mean?">${icon('shield-check')}Understand data labels</button>
                <button type="button" class="btn btn-sm btn-soft btn-block prompt-chip" data-prompt="Packing for Leh in July">${icon('list-checks')}High-altitude packing</button>
              </div>
            </div>
            <aside class="stack">
              <div class="card card-pad">
                <span class="eyebrow no-rule">What I can do</span>
                <ul class="prose small mt-1" style="padding-left:18px">
                  <li>Draft day-by-day itinerary ideas from a sentence.</li>
                  <li>Explain LIVE_VERIFIED, SCHEDULED, ESTIMATED and DEMO labels.</li>
                  <li>Point you to weather, routes and packing tools.</li>
                  <li>Suggest group planning steps and cost splits.</li>
                </ul>
              </div>
              <div class="card card-pad">
                <span class="eyebrow no-rule">What I will not do</span>
                <ul class="prose small mt-1" style="padding-left:18px">
                  <li>Invent live train or flight schedules.</li>
                  <li>Quote live hotel prices or availability.</li>
                  <li>Guarantee safety, weather or opening hours.</li>
                  <li>Book anything on your behalf.</li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const shell = root.querySelector('#chat-shell');
    const form = root.querySelector('#chat-form');
    const input = root.querySelector('#chat-input');
    let history = [];

    const append = (role, text) => {
      const node = document.createElement('div');
      node.className = `chat-msg ${role}`;
      node.innerHTML = role === 'assistant'
        ? `<span class="icon-disc sm">${icon('sparkles')}</span><div><strong>TripWeaver assistant</strong><p class="small mt-1">${escapeHtml(text)}</p></div>`
        : `<div style="text-align:right"><p class="small mt-1" style="margin:0">${escapeHtml(text)}</p></div>`;
      shell.appendChild(node);
      shell.scrollTop = shell.scrollHeight;
    };

    const ask = async (text) => {
      append('user', text);
      input.value = '';
      const thinking = document.createElement('div');
      thinking.className = 'chat-msg assistant';
      thinking.innerHTML = `<span class="icon-disc sm">${icon('loader-circle')}</span><div><p class="small muted mt-1">Thinking…</p></div>`;
      shell.appendChild(thinking);
      shell.scrollTop = shell.scrollHeight;
      try {
        const data = await api.post('/ai/assistant', { message: text, history }, { timeout: 30000 });
        const reply = data.reply || data.answer || data.text || 'I could not reach the planner right now.';
        history.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
        thinking.remove();
        append('assistant', reply);
      } catch (error) {
        thinking.remove();
        append('assistant', `Sorry — I could not reach the assistant. ${escapeHtml(error.message)}`);
        toast(error.message, { type: 'error' });
      }
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      ask(text);
    });
    root.querySelectorAll('.prompt-chip').forEach((chip) => {
      chip.addEventListener('click', () => ask(chip.dataset.prompt || ''));
    });
  }
};

register('/assistant', assistantPage);
