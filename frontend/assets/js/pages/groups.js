/* Group travel: list groups, create, join by invite code */

import { api } from '../lib/api.js';
import { register, navigate } from '../lib/router.js';
import { groupCard } from '../components/cards.js';
import { escapeHtml, icon, formatDateRange, refreshIcons, initials } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast, confirmDialog, setButtonLoading, modal } from '../lib/ui.js';

export const groupsPage = {
  title: 'Group trips — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Travel together',
        title: 'Vote on destinations, split costs, plan as a group.',
        lede: 'Create a group, share the invite code, vote on where to go and how to travel, and keep shared expenses visible. Settlement is a suggestion — money moves outside TripWeaver.',
        actions: `<button class="btn btn-primary" id="new-group">${icon('plus')}Create group</button><a class="btn btn-ghost" href="#/trips">${icon('luggage')}My trips</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div id="groups-host">${inlineLoader('Loading your groups…')}</div>
          <div class="section-head mt-4">
            <div><span class="eyebrow">Join an existing group</span><h2>Have an invite code?</h2><p>Ask the group owner for their code and enter it here.</p></div>
          </div>
          <div class="card card-pad">
            <form id="join-form" class="stack-sm">
              <div class="form-grid">
                <div class="field"><label for="invite-code">Invite code</label><input class="input" id="invite-code" name="inviteCode" maxlength="20" placeholder="e.g. WANDER7" required></div>
                <div class="field"><label>&nbsp;</label><button class="btn btn-primary" type="submit">${icon('log-in')}Join group</button></div>
              </div>
              <div class="form-error" id="join-error" role="alert"></div>
            </form>
          </div>
          <div class="data-note mt-4">${icon('shield-check')} Group votes and expenses are visible to members only. The demo group “Rajasthan February Escape” uses invite code WANDER7.</div>
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#groups-host');
    const joinForm = root.querySelector('#join-form');
    const joinError = root.querySelector('#join-error');

    const render = (groups) => {
      if (!groups.length) {
        host.innerHTML = emptyState({ iconName: 'users', title: 'No groups yet', body: 'Create a group and invite friends, or join one with an invite code.', action: { label: 'Create a group', href: '#' } });
        return;
      }
      host.innerHTML = `<div class="grid-3">${groups.map((group) => groupCard(group)).join('')}</div>`;
      refreshIcons(host);
    };

    try {
      const groups = await api.get('/groups');
      render(Array.isArray(groups) ? groups : groups.items || []);
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'groups-retry' });
      host.querySelector('#groups-retry')?.addEventListener('click', () => groupsPage.mount(ctx, root));
    }

    root.querySelector('#new-group')?.addEventListener('click', openNewGroup);

    joinForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      joinError.textContent = '';
      const button = joinForm.querySelector('button[type="submit"]');
      setButtonLoading(button, true);
      try {
        const group = await api.post('/groups/join', { inviteCode: joinForm.querySelector('#invite-code').value.trim() });
        toast('Joined group.', { type: 'success' });
        joinForm.reset();
        navigate(`/groups/${encodeURIComponent(group.id)}`);
      } catch (error) {
        joinError.textContent = error.message;
        setButtonLoading(button, false);
      }
    });
  }
};

function openNewGroup() {
  const instance = modal({
    title: 'Create a group',
    size: 'md',
    body: `
      <form id="new-group-form" class="form-grid">
        <div class="field"><label for="group-name">Group name</label><input class="input" id="group-name" name="name" required minlength="3" maxlength="100" placeholder="e.g. Rajasthan squad"></div>
        <div class="field"><label for="group-destination">Destination <span class="optional">optional</span></label><select class="select" id="group-destination" name="destinationId"><option value="">Decide together</option></select></div>
        <div class="field"><label for="group-start">Start date</label><input class="input" id="group-start" name="startDate" type="date" required></div>
        <div class="field"><label for="group-end">End date</label><input class="input" id="group-end" name="endDate" type="date" required></div>
        <div class="field full"><label for="group-description">Description <span class="optional">optional</span></label><textarea class="textarea" id="group-description" name="description" maxlength="1000" placeholder="What are you planning?"></textarea></div>
        <div class="form-error full" id="group-error" role="alert"></div>
      </form>
    `,
    footer: '<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="create-group">${icon("plus")}Create group</button>',
    onMount: async (dialog) => {
      try {
        const data = await api.get('/destinations?limit=48', { auth: false });
        const destinations = data.items || [];
        dialog.querySelector('#group-destination').innerHTML = `<option value="">Decide together</option>${destinations.map((destination) => `<option value="${escapeHtml(destination.id)}">${escapeHtml(destination.name)} · ${escapeHtml(destination.stateName)}</option>`).join('')}`;
      } catch { /* leave optional destination empty */ }
      dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
      dialog.querySelector('#create-group')?.addEventListener('click', async () => {
        const form = dialog.querySelector('#new-group-form');
        const error = dialog.querySelector('#group-error');
        error.textContent = '';
        const data = Object.fromEntries(new FormData(form).entries());
        if (!data.name.trim()) { error.textContent = 'Give the group a name.'; return; }
        if (data.endDate < data.startDate) { error.textContent = 'The end date must be on or after the start date.'; return; }
        const button = dialog.querySelector('#create-group');
        setButtonLoading(button, true);
        try {
          const group = await api.post('/groups', {
            name: data.name.trim(),
            destinationId: data.destinationId || null,
            startDate: data.startDate,
            endDate: data.endDate,
            description: data.description.trim()
          });
          instance.close();
          toast('Group created.', { type: 'success' });
          navigate(`/groups/${encodeURIComponent(group.id)}`);
        } catch (requestError) {
          error.textContent = requestError.message;
          setButtonLoading(button, false);
        }
      });
    }
  });
}

register('/groups', groupsPage);
