/* Register page */

import { store } from '../lib/store.js';
import { register, navigate, parseLocation } from '../lib/router.js';
import { escapeHtml, icon, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, toast, setButtonLoading } from '../lib/ui.js';

export const registerPage = {
  title: 'Create an account — TripWeaver',
  async render() {
    const { query } = parseLocation();
    const next = query.next || '/dashboard';
    return `
      ${pageHero({
        eyebrow: 'Join TripWeaver',
        title: 'Create your travel account.',
        lede: 'Your plans, saved destinations and groups live under your account. Demo mode stores data on this development server only.',
        actions: `<a class="btn btn-ghost" href="#/login">${icon('log-in')}Already have an account?</a>`
      })}
      <section class="section-tight">
        <div class="container" style="max-width:420px;margin:0 auto">
          <div id="register-host">${inlineLoader('Preparing registration…')}</div>
          <input type="hidden" id="register-next" value="${escapeHtml(next)}">
        </div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#register-host');
    host.innerHTML = `
      <form id="register-form" class="form-grid">
        <div class="field full"><label for="reg-fullName">Full name</label><input class="input" id="reg-fullName" name="fullName" required minlength="2" maxlength="80" placeholder="Demo Traveller"></div>
        <div class="field full"><label for="reg-email">Email</label><input class="input" id="reg-email" name="email" type="email" required placeholder="you@example.in"></div>
        <div class="field full"><label for="reg-password">Password</label><input class="input" id="reg-password" name="password" type="password" required minlength="8" placeholder="••••••••"></div>
        <div class="form-error full" id="register-error" role="alert"></div>
        <div class="field full"><button class="btn btn-primary btn-block" type="submit">${icon('user-plus')}Create account</button></div>
        <div class="row mt-2 small muted" style="justify-content:space-between">
          <a class="btn-link" href="#/login">Already have an account?</a>
          <a class="btn-link" href="/">Back to home</a>
        </div>
      </form>
    `;
    refreshIcons(host);

    root.querySelector('#register-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const error = root.querySelector('#register-error');
      error.textContent = '';
      const button = root.querySelector('#register-form button[type="submit"]');
      setButtonLoading(button, true);
      try {
        await store.register({
          fullName: root.querySelector('#reg-fullName').value.trim(),
          email: root.querySelector('#reg-email').value.trim(),
          password: root.querySelector('#reg-password').value
        });
        const next = root.querySelector('#register-next')?.value || '/dashboard';
        navigate(next);
      } catch (requestError) {
        error.textContent = requestError.message;
        setButtonLoading(button, false);
      }
    });
  }
};

register('/register', registerPage);
