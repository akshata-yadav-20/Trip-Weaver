import { completeSignIn, friendlyAuthError, registerWithEmail } from '../firebase-client.js';
import {
  clearAlert,
  clearFieldErrors,
  setAlert,
  setButtonLoading,
  setFieldError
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
  const next = resolveAuthNext('/generator');
  updateNextLinks(next);
  if (await redirectIfSignedIn(next)) return;

  setupPasswordToggles();

  const form = document.getElementById('register-form');
  const alert = document.querySelector('[data-form-alert]');
  const submit = document.getElementById('register-submit');
  const google = document.getElementById('google-register');
  if (!form) return;

  clearFieldErrorOnInput(form);
  wireGoogleButton({ button: google, alert, next });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAlert(alert);
    clearFieldErrors(form);

    const name = form.elements.namedItem('name').value.trim();
    const email = form.elements.namedItem('email').value.trim();
    const password = form.elements.namedItem('password').value;
    const confirmPassword = form.elements.namedItem('confirmPassword').value;
    let valid = true;

    if (name.length < 2) {
      setFieldError(form, 'name', 'Enter your name (at least 2 characters).');
      valid = false;
    }
    if (!validateEmail(email)) {
      setFieldError(form, 'email', 'Enter a valid email address.');
      valid = false;
    }
    if (password.length < 8) {
      setFieldError(form, 'password', 'Use at least 8 characters.');
      valid = false;
    }
    if (confirmPassword !== password) {
      setFieldError(form, 'confirmPassword', 'The passwords do not match.');
      valid = false;
    }
    if (!valid) return;

    setButtonLoading(submit, true, 'Creating your account…');
    let firebaseUser = null;
    try {
      firebaseUser = await registerWithEmail(name, email, password);
      await completeSignIn(firebaseUser);
      window.location.assign(next);
    } catch (error) {
      const baseMessage = friendlyAuthError(error);
      const message =
        firebaseUser && error?.status
          ? `${baseMessage} Your Firebase account was created, so try logging in instead of registering again.`
          : baseMessage;
      revealAuthAlert(alert, message);
    } finally {
      setButtonLoading(submit, false);
    }
  });
}
