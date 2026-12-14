/* Profile: preferences, notifications, saved items, data export */

import { api } from '../lib/api.js';
import { store } from '../lib/store.js';
import { register, navigate } from '../lib/router.js';
import { escapeHtml, icon, formatDateShort, refreshIcons, initials } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast, confirmDialog, setButtonLoading, modal } from '../lib/ui.js';

export const profilePage = {
  title: 'Profile — TripWeaver',
  async render(ctx) {
    return `
      ${pageHero({
        eyebrow: 'Your account',
        title: 'Preferences, saved places and data.',
        lede: 'Edit your profile, manage notification and travel preferences, and export everything TripWeaver holds about you.',
        actions: `<a class="btn btn-ghost" href="#/dashboard">${icon('arrow-left')}Dashboard</a>`
      })}
      <section class="section-tight">
        <div class="container" id="profile-host">${inlineLoader('Loading your profile…')}</div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#profile-host');

    const render = (data) => {
      const user = data.user || {};
      const prefs = data.preferences || {};
      const counts = data.counts || {};
      const notifications = data.notifications || [];
      const saved = data.saved || {};

      host.innerHTML = `
        <div class="split mt-3" style="grid-template-columns:minmax(0,1.3fr) minmax(0,.75fr);align-items:start">
          <div class="stack">
            <div class="card card-pad">
              <div class="between" style="align-items:flex-start;gap:12px">
                <div>
                  <span class="tag">${escapeHtml(store.state.apiMode === 'supabase' ? 'Supabase' : 'Demo store')}</span>
                  <h1>${escapeHtml(user.fullName || 'Traveller')}</h1>
                  <p class="small muted">${escapeHtml(user.email || '')} ${user.isDemoAccount ? '· demo account' : ''}</p>
                </div>
                <div style="width:56px;height:56px;border-radius:50%;background:var(--surface-2);display:grid;place-items:center;font-weight:700;color:var(--ink)">${initials(user.fullName || 'T')}</div>
              </div>
              <div class="form-grid mt-2">
                <div class="field full"><label for="prof-fullName">Full name</label><input class="input" id="prof-fullName" name="fullName" value="${escapeHtml(user.fullName || '')}"></div>
                <div class="field full"><label for="prof-avatar">Avatar URL <span class="tiny muted">https only</span></label><input class="input" id="prof-avatar" name="avatarUrl" type="url" value="${escapeHtml(user.avatarUrl || '')}"></div>
                <div class="form-error full" id="prof-error" role="alert"></div>
                <div class="field full"><button class="btn btn-primary" id="save-profile">${icon('save')}Save profile</button></div>
              </div>
            </div>

            <div class="card card-pad mt-3">
              <div class="between"><h3 style="font-size:1rem">Travel preferences</h3><a class="btn-link tiny" href="#/profile/preferences">Edit</a></div>
              <div class="summary-grid mt-2" style="grid-template-columns:repeat(3,1fr)">
                <div class="summary-tile"><span class="label">Preferred transport</span><div class="value sm">${escapeHtml(prefs.preferredTransport || '—')}</div></div>
                <div class="summary-tile"><span class="label">Stay style</span><div class="value sm">${escapeHtml(prefs.preferredAccommodation || '—')}</div></div>
                <div class="summary-tile"><span class="label">Budget level</span><div class="value sm">${escapeHtml(prefs.budgetLevel || '—')}</div></div>
                <div class="summary-tile"><span class="label">Travel pace</span><div class="value sm">${escapeHtml(prefs.travelPace || '—')}</div></div>
                <div class="summary-tile"><span class="label">Interests</span><div class="value sm">${(prefs.interests || []).join(', ') || '—'}</div></div>
                <div class="summary-tile"><span class="label">Dietary</span><div class="value sm">${escapeHtml(prefs.dietary || '—')}</div></div>
              </div>
            </div>

            <div class="card card-pad mt-3">
              <div class="between"><span class="eyebrow no-rule">Account actions</span></div>
              <div class="row mt-2" style="gap:8px;flex-wrap:wrap">
                <button type="button" class="btn btn-sm btn-ghost" id="export-data">${icon('download')}Export my data</button>
                ${!user.isDemoAccount ? `<button type="button" class="btn btn-sm btn-ghost text-danger" id="delete-account">${icon('trash-2')}Delete account</button>` : `<span class="tag tiny" title="Demo accounts cannot self-delete in demo mode">Demo account</span>`}
              </div>
              <p class="tiny muted mt-1">${escapeHtml(data.capabilities?.note || '')}</p>
            </div>
          </div>
          <aside class="stack">
            <div class="card card-pad">
              <div class="between"><h3 style="font-size:1rem">Notifications ${notifications.filter((n) => !n.readAt).length ? `<span class="tag tiny">${notifications.filter((n) => !n.readAt).length} unread</span>` : ''}</h3></div>
              ${notifications.length ? `
                <div class="stack-sm mt-2">
                  ${notifications.map((item) => `
                    <div class="alert-card" style="cursor:pointer" data-notify="${escapeHtml(item.id)}">
                      <span class="icon-disc sm">${icon(item.type === 'group' ? 'users' : 'bell')}</span>
                      <div style="flex:1"><h4>${escapeHtml(item.title)}</h4><p class="small">${escapeHtml(item.message)}</p><span class="tiny muted">${formatDateShort(item.createdAt)} ${item.readAt ? '· read' : '· unread'}</span></div>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="small muted mt-2">No notifications.</p>`}
            </div>
            <div class="card card-pad mt-3">
              <div class="between"><h3 style="font-size:1rem">Saved places</h3></div>
              <div class="summary-grid mt-2" style="grid-template-columns:1fr 1fr">
                <div class="summary-tile"><span class="label">Destinations</span><div class="value sm">${(saved.destinations || []).length}</div></div>
                <div class="summary-tile"><span class="label">Routes</span><div class="value sm">${(saved.routes || []).length}</div></div>
                <div class="summary-tile"><span class="label">Hotels</span><div class="value sm">${(saved.hotels || []).length}</div></div>
                <div class="summary-tile"><span class="label">Trips</span><div class="value sm">${counts.trips ?? 0}</div></div>
              </div>
            </div>
          </aside>
        </div>
      `;
      refreshIcons(host);

      host.querySelector('#save-profile')?.addEventListener('click', async () => {
        const error = host.querySelector('#prof-error');
        error.textContent = '';
        const button = host.querySelector('#save-profile');
        setButtonLoading(button, true);
        try {
          await api.patch('/auth/profile', {
            fullName: host.querySelector('#prof-fullName').value.trim(),
            avatarUrl: host.querySelector('#prof-avatar').value.trim() || null
          });
          await store.refreshMe();
          toast('Profile saved.', { type: 'success' });
          profilePage.mount(ctx, root);
        } catch (requestError) {
          error.textContent = requestError.message;
          setButtonLoading(button, false);
        }
      });

      host.querySelector('#export-data')?.addEventListener('click', async () => {
        try {
          const payload = await api.get('/profile/export');
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `tripweaver-data-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          toast('Data export downloaded.', { type: 'success' });
        } catch (error) { toast(error.message, { type: 'error' }); }
      });

      host.querySelector('#delete-account')?.addEventListener('click', async () => {
        const confirmed = await confirmDialog({
          title: 'Delete your account?',
          message: 'This removes your profile, plans, saved items and journal. It cannot be undone. Bookings recorded externally are not affected.',
          confirmLabel: 'Delete my account',
          danger: true
        });
        if (!confirmed) return;
        try {
          await api.delete('/auth/account', { confirm: 'DELETE' });
          toast('Account deletion requested.', { type: 'success' });
          await store.logout();
          navigate('/');
        } catch (error) { toast(error.message, { type: 'error' }); }
      });

      host.addEventListener('click', async (event) => {
        const notify = event.target.closest('[data-notify]');
        if (!notify) return;
        try {
          await api.post(`/profile/notifications/${encodeURIComponent(notify.dataset.notify)}/read`);
          toast('Marked as read.', { type: 'success' });
          profilePage.mount(ctx, root);
        } catch (error) { toast(error.message, { type: 'error' }); }
      });
    };

    try {
      const data = await api.get('/auth/me');
      const saved = await api.get('/profile/saved');
      render({ ...data, saved });
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'profile-retry' });
      host.querySelector('#profile-retry')?.addEventListener('click', () => profilePage.mount(ctx, root));
    }
  }
};

const INTEREST_OPTIONS = [
  ['mountains', 'Mountains'],
  ['beaches', 'Beaches'],
  ['historical', 'History & heritage'],
  ['religious', 'Sacred India'],
  ['adventure', 'Adventure'],
  ['wildlife', 'Wildlife'],
  ['waterfalls', 'Waterfalls'],
  ['cultural', 'Culture & crafts'],
  ['food', 'Food trails'],
  ['weekend', 'Weekend escapes'],
  ['hidden-gems', 'Hidden gems'],
  ['offbeat', 'Offbeat India']
];

const selectOptions = (options, selected) => options
  .map(([value, label]) => `<option value="${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`)
  .join('');

export const preferencesPage = {
  title: 'Travel preferences — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Your defaults',
        title: 'Plan with your travel style in mind.',
        lede: 'These defaults pre-fill planners and filters. They never override a choice you make in the moment.',
        actions: `<a class="btn btn-ghost" href="#/profile">${icon('arrow-left')}Back to profile</a>`
      })}
      <section class="section-tight">
        <div class="container" id="prefs-host">${inlineLoader('Loading preferences…')}</div>
      </section>
    `;
  },
  async mount(ctx, root) {
    const host = root.querySelector('#prefs-host');
    try {
      const prefs = await api.get('/profile/preferences');
      host.innerHTML = `
        <form id="prefs-form" class="card card-pad form-grid" style="max-width:760px">
          <div class="field"><label for="pref-transport">Preferred transport</label><select class="select" id="pref-transport" name="preferredTransport">${selectOptions([
            ['train', 'Train'], ['flight', 'Flight'], ['bus', 'Bus'], ['cab', 'Cab'], ['self-drive', 'Self-drive'], ['any', 'No preference']
          ], prefs.preferredTransport)}</select></div>
          <div class="field"><label for="pref-stay">Preferred stay</label><select class="select" id="pref-stay" name="preferredAccommodation">${selectOptions([
            ['homestay', 'Homestay'], ['hotel', 'Hotel'], ['hostel', 'Hostel'], ['guesthouse', 'Guesthouse'], ['resort', 'Resort'], ['any', 'No preference']
          ], prefs.preferredAccommodation)}</select></div>
          <div class="field"><label for="pref-budget">Budget level</label><select class="select" id="pref-budget" name="budgetLevel">${selectOptions([
            ['budget', 'Budget'], ['mid', 'Mid-range'], ['comfort', 'Comfort']
          ], prefs.budgetLevel)}</select></div>
          <div class="field"><label for="pref-pace">Travel pace</label><select class="select" id="pref-pace" name="travelPace">${selectOptions([
            ['slow', 'Slow'], ['balanced', 'Balanced'], ['fast', 'Fast']
          ], prefs.travelPace)}</select></div>
          <div class="field full"><label for="pref-dietary">Dietary preference</label><select class="select" id="pref-dietary" name="dietary">${selectOptions([
            ['none', 'No restriction'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['jain', 'Jain'], ['halal', 'Halal'], ['gluten-free', 'Gluten-free']
          ], prefs.dietary)}</select></div>
          <fieldset class="field full" style="border:0;padding:0;margin:0">
            <legend class="label" style="margin-bottom:8px">Interests</legend>
            <div class="row" style="gap:8px 16px;flex-wrap:wrap">
              ${INTEREST_OPTIONS.map(([id, label]) => `
                <label class="check-inline" style="display:flex;align-items:center;gap:6px">
                  <input type="checkbox" name="interests" value="${escapeHtml(id)}" ${(prefs.interests || []).includes(id) ? 'checked' : ''}>
                  <span class="small">${escapeHtml(label)}</span>
                </label>
              `).join('')}
            </div>
          </fieldset>
          <div class="form-error full" id="prefs-error" role="alert"></div>
          <div class="field full row" style="gap:8px">
            <button type="submit" class="btn btn-primary">${icon('save')}Save preferences</button>
            <a class="btn btn-ghost" href="#/profile">Cancel</a>
          </div>
        </form>
      `;
      refreshIcons(host);
      const form = host.querySelector('#prefs-form');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const error = host.querySelector('#prefs-error');
        error.textContent = '';
        const button = form.querySelector('button[type="submit"]');
        setButtonLoading(button, true);
        try {
          await api.patch('/profile/preferences', {
            preferredTransport: form.querySelector('#pref-transport').value,
            preferredAccommodation: form.querySelector('#pref-stay').value,
            budgetLevel: form.querySelector('#pref-budget').value,
            travelPace: form.querySelector('#pref-pace').value,
            dietary: form.querySelector('#pref-dietary').value,
            interests: [...form.querySelectorAll('input[name="interests"]:checked')].map((input) => input.value)
          });
          await store.refreshMe();
          toast('Travel preferences saved.', { type: 'success' });
          navigate('/profile');
        } catch (requestError) {
          error.textContent = requestError.message;
          setButtonLoading(button, false);
        }
      });
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'prefs-retry' });
      host.querySelector('#prefs-retry')?.addEventListener('click', () => preferencesPage.mount(ctx, root));
    }
  }
};

register('/profile', profilePage, { auth: true });
register('/profile/preferences', preferencesPage, { auth: true });
