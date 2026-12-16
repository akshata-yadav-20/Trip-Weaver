import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { apiFetch } from './api.js';

let authPromise = null;

async function createFirebaseAuth() {
  const site = await apiFetch('/api/config');
  if (!site.firebase?.web) {
    throw new Error('Sign-in is not configured on this site yet.');
  }
  if (!site.features?.authReady) {
    throw new Error('Sign-in is not fully configured on this site yet.');
  }

  const firebaseConfig = Object.fromEntries(
    Object.entries(site.firebase.web).filter(([, value]) => Boolean(value))
  );
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

export function getFirebaseAuth() {
  if (!authPromise) {
    authPromise = createFirebaseAuth().catch((error) => {
      authPromise = null;
      throw error;
    });
  }
  return authPromise;
}

export async function loginWithEmail(email, password) {
  const auth = await getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function registerWithEmail(name, email, password) {
  const auth = await getFirebaseAuth();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: name });
  await credential.user.reload();
  return auth.currentUser || credential.user;
}

export async function loginWithGoogle() {
  const auth = await getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth, provider);
  return credential.user;
}

export async function requestPasswordReset(email) {
  const auth = await getFirebaseAuth();
  await sendPasswordResetEmail(auth, email);
}

export async function completeSignIn(user) {
  const idToken = await user.getIdToken(true);
  await apiFetch('/api/auth/session', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` }
  });
  try {
    await signOut(await getFirebaseAuth());
  } catch {
    // The server session is already established; a stale client auth state is harmless.
  }
}

export function friendlyAuthError(error) {
  const code = error?.code || '';
  const messages = {
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/user-not-found': 'Email or password is incorrect.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/email-already-in-use': 'An account already exists with this email. Try logging in.',
    'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
    'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
    'auth/cancelled-popup-request': 'Google sign-in was cancelled.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow popups and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled yet.',
    'auth/too-many-requests': 'Too many attempts. Please wait a little and try again.',
    'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection.',
    'auth/unauthorized-domain': 'This domain is not authorised for sign-in.',
    'auth/invalid-api-key': 'Sign-in is not configured correctly on this site.',
    'auth/configuration-not-found': 'Sign-in is not configured correctly on this site.',
    'auth/internal-error': 'The sign-in service hit an internal error. Please try again.',
    'auth/account-exists-with-different-credential': 'This email already uses a different sign-in method.',
    'auth/admin-restricted-operation': 'This sign-in method is disabled.',
    'auth/missing-password': 'Enter your password.',
    'auth/credential-already-in-use': 'Those credentials are already linked to another account.'
  };
  if (messages[code]) return messages[code];
  if (error?.status || error?.code?.includes?.('NOT_CONFIGURED')) {
    return error.message || 'Sign-in is unavailable right now.';
  }
  return error?.message || 'Sign-in failed. Please try again.';
}

export function friendlyPasswordResetError(error) {
  const code = error?.code || '';
  const messages = {
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/missing-email': 'Enter your email address first.',
    'auth/user-not-found': 'No TRIP WEAVER account was found with that email.',
    'auth/too-many-requests': 'Too many reset attempts. Please wait a little and try again.',
    'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection.',
    'auth/unauthorized-domain': 'This domain is not authorised for sign-in.',
    'auth/invalid-api-key': 'Sign-in is not configured correctly on this site.'
  };
  if (messages[code]) return messages[code];
  return friendlyAuthError(error);
}
