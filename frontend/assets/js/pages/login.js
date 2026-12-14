/* Login page */

import { store } from '../lib/store.js';
import { register, navigate, parseLocation } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, toast, setButtonLoading } from '../lib/ui.js';

export const loginPage = {
  title: 'Sign in — TripWeaver',
  async render() {
    const { query } = parseLocation();
    const next = query.next || '/dashboard';
    return `
      ${pageHero({
        eyebrow: 'Welcome back',
        title: 'Sign in to your trips.',
        lede: 'Demo login: demo@tripweaver.in / Demo@1234. Admin: admin@tripweaver.in / Admin@1234.',
        actions: `<a class="btn btn-ghost" href="#/register">${icon('user-plus')}Create an account</a>`
      })}
      <section class="section-tight">
        <div class="container" style="max-width:420px;margin:0 auto">
          <div id="login-host">${inlineLoader('Preparing sign-in…')}</div>
          <input type="hidden" id="login-next" value="${escapeHtml(next)}">
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#login-host');
    host.innerHTML = `
      <form id="login-form" class="form-grid">
        <div class="field full"><label for="login-email">Email</label><input class="input" id="login-email" name="email" type="email" required placeholder="demo@tripweaver.in"></div>
        <div class="field full"><label for="login-password">Password</label><input class="input" id="login-password" name="password" type="password" required placeholder="Demo@1234"></div>
        <div class="form-error full" id="login-error" role="alert"></div>
        <div class="field full"><button class="btn btn-primary btn-block" type="submit">${icon('log-in')}Sign in</button></div>
        <div class="row mt-2 small muted" style="justify-content:space-between">
          <a class="btn-link" href="#/register">No account? Create one</a>
          <a class="btn-link" href="/">Back to home</a>
        </div>
      </form>
    `;
    refreshIcons(host);

    root.querySelector('#login-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const error = root.querySelector('#login-error');
      error.textContent = '';
      const button = root.querySelector('#login-form button[type="submit"]');
      setButtonLoading(button, true);
      try {
        await store.login(root.querySelector('#login-email').value, root.querySelector('#login-password').value);
        const next = root.querySelector('#login-next')?.value || '/dashboard';
        navigate(next);
      } catch (requestError) {
        error.textContent = requestError.message;
        setButtonLoading(button, false);
      }
    });
  }
};

register('/login', loginPage);
