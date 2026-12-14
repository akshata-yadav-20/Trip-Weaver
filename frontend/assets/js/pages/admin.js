/* Admin status page — configuration and health (admin only) */

import { api } from '../lib/api.js';
import { register } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader } from '../lib/ui.js';

export const adminPage = {
  title: 'Admin status — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Admin status',
        title: 'Platform configuration.',
        lede: 'Health, mode and configured integrations. Admin only.',
        actions: `<a class="btn btn-ghost" href="#/dashboard">${icon('arrow-left')}Dashboard</a>`
      })}
      <section class="section-tight">
        <div class="container" id="admin-host">${inlineLoader('Loading status…')}</div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#admin-host');
    try {
      const health = await api.get('/health', { auth: false });
      const data = health || {};
      host.innerHTML = `
        <div class="grid-3 mt-3">
          <div class="summary-tile"><span class="label">Status</span><div class="value">${escapeHtml(data.status || '—')}</div></div>
          <div class="summary-tile"><span class="label">Mode</span><div class="value">${escapeHtml(data.mode || '—')}</div></div>
          <div class="summary-tile"><span class="label">Environment</span><div class="value">${escapeHtml(data.environment || '—')}</div></div>
          <div class="summary-tile"><span class="label">Database</span><div class="value">${escapeHtml(data.database || '—')}</div></div>
          <div class="summary-tile"><span class="label">Gemini</span><div class="value">${data.geminiConfigured ? 'Configured' : 'Not configured'}</div></div>
          <div class="summary-tile"><span class="label">Supabase</span><div class="value">${data.supabaseConfigured ? 'Configured' : 'Not configured'}</div></div>
        </div>
        <div class="card card-pad mt-3">
          <span class="eyebrow no-rule">Providers</span>
          <div class="summary-grid mt-2" style="grid-template-columns:repeat(3,1fr)">
            <div class="summary-tile"><span class="label">Weather</span><div class="value sm">${escapeHtml(data.weatherProvider || '—')}</div></div>
            <div class="summary-tile"><span class="label">Version</span><div class="value sm">${escapeHtml(data.version || '—')}</div></div>
            <div class="summary-tile"><span class="label">Time</span><div class="value sm">${escapeHtml(data.time || '—')}</div></div>
          </div>
        </div>
        <div class="data-note mt-4">${icon('shield-check')} This page is administrative. Demo credentials do not grant admin access.</div>
      `;
      refreshIcons(host);
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'admin-retry' });
      host.querySelector('#admin-retry')?.addEventListener('click', () => adminPage.mount(ctx, root));
    }
  }
};

register('/admin', adminPage, { auth: true, admin: true });
