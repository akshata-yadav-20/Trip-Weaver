import {
  completeSignIn,
  friendlyAuthError,
  friendlyPasswordResetError,
  loginWithEmail,
  requestPasswordReset
} from '../firebase-client.js';
import {
  clearAlert,
  clearFieldErrors,
  setAlert,
  setButtonLoading,
  setFieldError,
  showToast
} from '../ui.js';
import {
  clearFieldErrorOnInput,
  redirectIfSignedIn,
  resolveAuthNext,
  revealAuthAlert,
  setupPasswordToggles,
  updateNextLinks,
  validateEmail,
  wireGoogleButton
} from './auth-common.js';

export async function init() {
  const next = resolveAuthNext('/trips');
  updateNextLinks(next);
  if (await redirectIfSignedIn(next)) return;

  setupPasswordToggles();

  const form = document.getElementById('login-form');
  const alert = document.querySelector('[data-form-alert]');
  const submit = document.getElementById('login-submit');
  const google = document.getElementById('google-login');
  const forgot = document.getElementById('forgot-password');
  if (!form) return;

  clearFieldErrorOnInput(form);
  wireGoogleButton({ button: google, alert, next });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAlert(alert);
    clearFieldErrors(form);

    const email = form.elements.namedItem('email').value.trim();
    const password = form.elements.namedItem('password').value;
    let valid = true;

    if (!email) {
      setFieldError(form, 'email', 'Enter your email address.');
      valid = false;
    } else if (!validateEmail(email)) {
      setFieldError(form, 'email', 'Enter a valid email address.');
      valid = false;
    }
    if (!password) {
      setFieldError(form, 'password', 'Enter your password.');
      valid = false;
    }
    if (!valid) return;

    setButtonLoading(submit, true, 'Logging in…');
    try {
      const user = await loginWithEmail(email, password);
      await completeSignIn(user);
      window.location.assign(next);
    } catch (error) {
      revealAuthAlert(alert, friendlyAuthError(error));
    } finally {
      setButtonLoading(submit, false);
    }
  });

  forgot?.addEventListener('click', async () => {
    clearAlert(alert);
    clearFieldErrors(form);
    const email = form.elements.namedItem('email').value.trim();
    if (!validateEmail(email)) {
      setFieldError(form, 'email', 'Enter your email first, then tap “Forgot password”.');
      form.elements.namedItem('email').focus();
      return;
    }

    setButtonLoading(forgot, true, 'Sending…');
    try {
      await requestPasswordReset(email);
      showToast('Password reset email sent. Check your inbox.');
    } catch (error) {
      revealAuthAlert(alert, friendlyPasswordResetError(error));
    } finally {
      setButtonLoading(forgot, false);
    }
  });
}
