/* Single group detail: members, votes, expenses, settlement */

import { api } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate } from '../lib/router.js';
import { escapeHtml, icon, formatDateRange, formatDateShort, refreshIcons, inr, initials, titleCase } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, toast, confirmDialog, setButtonLoading, modal } from '../lib/ui.js';

const VOTE_TYPES = ['destination', 'transport', 'stay', 'activity', 'date'];

export const groupPage = {
  title: 'Group — TripWeaver',
  async render(ctx) {
    return `
      ${pageHero({
        eyebrow: 'Group trip',
        title: 'Vote together, split fairly.',
        lede: 'Members vote on destination, transport, stay, activity and dates. Expenses are shared and settlement is suggested — you still pay each other outside TripWeaver.',
        actions: `<a class="btn btn-ghost" href="#/groups">${icon('arrow-left')}All groups</a>`
      })}
      <section class="section-tight">
        <div class="container" id="group-host">${inlineLoader('Loading group…')}</div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#group-host');
    let group = null;

    const render = () => {
      if (!group) return;
      const memberAvatars = (group.members || []).slice(0, 5);
      host.innerHTML = `
        <div class="split mt-3" style="grid-template-columns:minmax(0,1.4fr) minmax(0,.7fr);align-items:start">
          <div class="stack">
            <div class="card card-pad">
              <div class="between">
                <div>
                  <span class="tag">${escapeHtml(group.role || 'member')}</span>
                  <h1>${escapeHtml(group.name)}</h1>
                  <p class="small muted">${formatDateRange(group.startDate, group.endDate)} · ${escapeHtml(group.inviteCode || '')}</p>
                </div>
                <div class="row" style="gap:6px">
                  <button type="button" class="btn btn-sm btn-soft" id="copy-code">${icon('copy')}Copy code</button>
                  <button type="button" class="btn btn-sm btn-ghost" id="leave-group" ${group.role === 'owner' ? 'disabled' : ''}>${icon('log-out')}Leave</button>
                </div>
              </div>
              <p class="mt-1">${escapeHtml(group.description || 'No description yet.')}</p>
            </div>

            <div class="card card-pad mt-3">
              <div class="between"><span class="eyebrow no-rule">Members</span><span class="tiny muted">${group.memberCount} member${group.memberCount === 1 ? '' : 's'}</span></div>
              <div class="member-stack" style="display:flex;flex-wrap:wrap;gap:8px">
                ${memberAvatars.map((member) => `
                  <span class="avatar" title="${escapeHtml(member.name || 'Traveller')}" style="${member.isYou ? 'box-shadow:inset 0 0 0 2px var(--teal)' : ''}">${initials(member.name || 'T')}</span>
                `).join('')}
                ${(group.memberCount || 0) > 5 ? `<span class="tiny muted">+${group.memberCount - 5} more</span>` : ''}
              </div>
            </div>

            <div class="card card-pad mt-3">
              <div class="between"><h3 style="font-size:1rem">Group votes</h3><span class="tag">${group.currentUserVotes?.length ? 'You voted' : 'Vote now'}</span></div>
              <div class="vote-list mt-2">
                ${VOTE_TYPES.map((type) => {
                  const result = group.voteResults?.[type];
                  const alreadyVoted = (group.currentUserVotes || []).some((v) => v.optionType === type);
                  if (!result) return `<div class="vote-row"><span class="tiny muted">${titleCase(type)}</span><span class="tiny muted">No options yet</span></div>`;
                  return `
                    <div class="vote-row">
                      <div style="flex:1"><span class="tiny muted">${titleCase(type)}</span></div>
                      <div style="text-align:right">
                        ${result.options.map((option) => `
                          <button type="button" class="btn btn-sm btn-ghost vote-btn ${alreadyVoted && group.currentUserVotes.some((v) => v.optionType === type && v.optionId === option.optionId) ? 'btn-soft' : ''}" data-vote-type="${escapeHtml(type)}" data-vote-id="${escapeHtml(option.optionId)}" data-vote-label="${escapeHtml(option.optionLabel)}">
                            ${escapeHtml(option.optionLabel)} <span class="tiny muted">${option.count}</span>
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="data-note mt-2">${icon('info')} One vote per type per member. Voting again replaces your previous choice for that type.</div>
            </div>

            <div class="card card-pad mt-3">
              <div class="between"><span class="eyebrow no-rule">Shared expenses</span><button type="button" class="btn btn-sm btn-soft" id="add-expense">${icon('plus')}Add expense</button></div>
              ${(group.expenses || []).length ? `
                <div class="mt-2">
                  ${(group.expenses || []).map((expense) => `
                    <div class="expense-row" style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
                      <div>
                        <div class="desc">${escapeHtml(expense.description)}</div>
                        <div class="meta small muted">${escapeHtml(expense.paidByName || 'Traveller')} paid · split ${escapeHtml((expense.splitNames || []).join(', '))}</div>
                      </div>
                      <div class="expense-amount">${inr(expense.amount)}</div>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="small muted mt-2">No shared expenses yet.</p>`}
            </div>
          </div>
          <aside class="stack">
            <div class="card card-pad">
              <div class="between"><h3 style="font-size:1rem">Settlement</h3><span class="tag">Suggestion only</span></div>
              <p class="small muted mt-1">${escapeHtml(group.settlement?.note || 'Equal split across members.')} Total spent ${inr(group.settlement?.totalSpent || 0)}.</p>
              <div class="mt-2">
                ${(group.settlement?.transfers || []).map((transfer) => `
                  <div class="transfer-row" style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">
                    <span>${escapeHtml((group.members || []).find((m) => m.userId === transfer.from)?.name || 'Someone')} → ${escapeHtml((group.members || []).find((m) => m.userId === transfer.to)?.name || 'Someone')}</span>
                    <strong>${inr(transfer.amount)}</strong>
                  </div>
                `).join('') || '<p class="small muted">No transfers to suggest.</p>'}
              </div>
              <div class="data-note mt-2">${icon('shield-check')} Settlement is a local calculation. TripWeaver never handles money.</div>
            </div>
          </aside>
        </div>
      `;
      refreshIcons(host);
      bindActions();
    };

    const bindActions = () => {
      host.querySelector('#copy-code')?.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(group.inviteCode || ''); toast('Invite code copied.', { type: 'success' }); } catch { toast('Copy failed.', { type: 'error' }); }
      });
      host.querySelector('#add-expense')?.addEventListener('click', openAddExpense);
      host.querySelectorAll('.vote-btn').forEach((button) => button.addEventListener('click', () => {
        const type = button.dataset.voteType;
        const id = button.dataset.voteId;
        const label = button.dataset.voteLabel;
        openVote(type, id, label);
      }));
      host.querySelector('#leave-group')?.addEventListener('click', async () => {
        const confirmed = await confirmDialog({ title: 'Leave this group?', message: 'Your votes and shared expenses stay with the group record.', confirmLabel: 'Leave group', danger: true });
        if (!confirmed) return;
        try { await api.delete(`/groups/${encodeURIComponent(group.id)}/members/${encodeURIComponent(store.state.user?.id || '')}`); toast('Left the group.', { type: 'success' }); navigate('/groups'); }
        catch (error) { toast(error.message, { type: 'error' }); }
      });
    };

    const load = async () => {
      try {
        group = await api.get(`/groups/${encodeURIComponent(ctx.params.id)}`);
        render();
      } catch (error) {
        host.innerHTML = errorState(error, { retryId: 'group-retry' });
        host.querySelector('#group-retry')?.addEventListener('click', load);
      }
    };

    const openVote = (type, id, label) => {
      const instance = modal({
        title: `Vote: ${escapeHtml(titleCase(type))}`,
        size: 'sm',
        body: `<p class="small">Choose your option for ${escapeHtml(titleCase(type))}. This replaces any previous vote of this type.</p>`,
        footer: `<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="save-vote">${icon('check')}Vote ${escapeHtml(label)}</button>`,
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#save-vote')?.addEventListener('click', async () => {
            const button = dialog.querySelector('#save-vote');
            setButtonLoading(button, true);
            try {
              await api.post(`/groups/${encodeURIComponent(group.id)}/votes`, { optionType: type, optionId: id, optionLabel: label });
              const updated = await api.get(`/groups/${encodeURIComponent(group.id)}`);
              group = updated;
              render();
              instance.close();
              toast('Vote recorded.', { type: 'success' });
            } catch (error) {
              toast(error.message, { type: 'error' });
              setButtonLoading(button, false);
            }
          });
        }
      });
    };

    const openAddExpense = () => {
      const instance = modal({
        title: 'Add shared expense',
        size: 'md',
        body: `
          <form id="expense-form" class="form-grid">
            <div class="field"><label for="exp-desc">Description</label><input class="input" id="exp-desc" name="description" required maxlength="160" placeholder="e.g. Heritage stay deposit"></div>
            <div class="field"><label for="exp-amount">Amount (₹)</label><input class="input" id="exp-amount" name="amount" type="number" min="1" step="1" required></div>
            <div class="field full"><label for="exp-split">Split with <span class="tiny muted">member user IDs, comma separated</span></label><textarea class="textarea" id="exp-split" name="splitWith" maxlength="300" placeholder="Leave empty to split with all members"></textarea></div>
            <div class="form-error" id="expense-error" role="alert"></div>
          </form>
        `,
        footer: '<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="save-expense">${icon("plus")}Add expense</button>',
        onMount: (dialog) => {
          dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
          dialog.querySelector('#save-expense')?.addEventListener('click', async () => {
            const form = dialog.querySelector('#expense-form');
            const error = dialog.querySelector('#expense-error');
            error.textContent = '';
            const data = Object.fromEntries(new FormData(form).entries());
            if (!data.description.trim()) { error.textContent = 'Describe the expense.'; return; }
            if (!(Number(data.amount) > 0)) { error.textContent = 'Enter an amount above zero.'; return; }
            const button = dialog.querySelector('#save-expense');
            setButtonLoading(button, true);
            try {
              const splitWith = data.splitWith ? data.splitWith.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
              await api.post(`/groups/${encodeURIComponent(group.id)}/expenses`, {
                description: data.description.trim(),
                amount: Number(data.amount),
                splitWith
              });
              const updated = await api.get(`/groups/${encodeURIComponent(group.id)}`);
              group = updated;
              render();
              instance.close();
              toast('Expense added.', { type: 'success' });
            } catch (requestError) {
              error.textContent = requestError.message;
              setButtonLoading(button, false);
            }
          });
        }
      });
    };

    load();
  }
};

register('/groups/:id', groupPage, { auth: true });
