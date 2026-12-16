import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { config } from './config.js';
import { AppError, serviceUnavailable } from './errors.js';

let firebaseAuth = null;

function createCredential() {
  if (config.firebase.serviceAccountJson) {
    let serviceAccount;
    try {
      serviceAccount = JSON.parse(config.firebase.serviceAccountJson);
    } catch {
      throw serviceUnavailable(
        'Firebase Admin credentials are not valid JSON.',
        'AUTH_NOT_CONFIGURED'
      );
    }
    return cert(serviceAccount);
  }

  if (config.firebase.clientEmail && config.firebase.privateKey) {
    return cert({
      projectId: config.firebase.projectId,
      clientEmail: config.firebase.clientEmail,
      privateKey: config.firebase.privateKey
    });
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return applicationDefault();
  }

  throw serviceUnavailable(
    'Firebase Admin is not configured on this server.',
    'AUTH_NOT_CONFIGURED'
  );
}

export function getFirebaseAuth() {
  if (!config.firebase.adminConfigured) {
    throw serviceUnavailable(
      'Firebase Admin is not configured on this server.',
      'AUTH_NOT_CONFIGURED'
    );
  }

  if (!firebaseAuth) {
    try {
      const app = getApps().length
        ? getApps()[0]
        : initializeApp({
            projectId: config.firebase.projectId || undefined,
            credential: createCredential()
          });
      firebaseAuth = getAuth(app);
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error('[auth] Firebase Admin could not be initialised:', error?.message);
      throw serviceUnavailable(
        'Firebase Admin credentials could not be loaded.',
        'AUTH_NOT_CONFIGURED'
      );
    }
  }

  return firebaseAuth;
}
