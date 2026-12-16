import { getCurrentUser, nextFromLocation } from '../api.js';
import { completeSignIn, friendlyAuthError, loginWithGoogle } from '../firebase-client.js';
import { clearAlert, setAlert, setButtonLoading } from '../ui.js';

export function revealAuthAlert(alert, message, type = 'error') {
  setAlert(alert, message, type);
  alert?.scrollIntoView({ block: 'center' });
}

export function resolveAuthNext(fallback) {
  const next = nextFromLocation(fallback);
  if (/^\/(login|register)(\/|$|\?)/.test(next)) return fallback;
  return next;
}

export function updateNextLinks(next) {
  for (const link of document.querySelectorAll('[data-next-link]')) {
    const base = link.getAttribute('href') || '/';
    const url = new URL(base, window.location.origin);
    url.searchParams.set('next', next);
    link.href = `${url.pathname}${url.search}`;
  }
}

export async function redirectIfSignedIn(next) {
  try {
    const user = await getCurrentUser();
    if (user) {
      window.location.replace(next);
      return true;
    }
  } catch {
    // If the session check is unavailable, let the sign-in form try instead.
  }
  return false;
}

export function setupPasswordToggles(root = document) {
  for (const button of root.querySelectorAll('[data-toggle-password]')) {
    button.addEventListener('click', () => {
      const control = button.closest('.password-control');
      const input = control?.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Hide' : 'Show';
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  }
}

export function clearFieldErrorOnInput(form) {
  if (!form) return;
  form.addEventListener('input', (event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) &&
      !(target instanceof HTMLTextAreaElement) &&
      !(target instanceof HTMLSelectElement)
    ) {
      return;
    }
    const error = form.querySelector(`[data-error-for="${target.name}"]`);
    if (error) error.textContent = '';
    target.removeAttribute('aria-invalid');
  });
}

export function validateEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function wireGoogleButton({ button, alert, next }) {
  if (!button) return;
  button.addEventListener('click', async () => {
    clearAlert(alert);
    setButtonLoading(button, true, 'Opening Google…');
    try {
      const user = await loginWithGoogle();
      await completeSignIn(user);
      window.location.assign(next);
    } catch (error) {
      const message = error?.status
        ? `${friendlyAuthError(error)} You signed in with Google, but TRIP WEAVER could not start your app session. Please try again.`
        : friendlyAuthError(error);
      revealAuthAlert(alert, message);
    } finally {
      setButtonLoading(button, false);
    }
  });
}
