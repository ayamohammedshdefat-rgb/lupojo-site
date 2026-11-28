import { getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, inMemoryPersistence, initializeAuth, type Auth } from 'firebase/auth';

/**
 * Firebase client SDK, used ONLY by the dashboard sign-in form (see eslint no-restricted-imports).
 * Persistence is in-memory: the httpOnly session cookie is the only long-lived credential.
 */
let auth: Auth | null = null;

export function clientAuth(): Auth {
  if (auth) return auth;
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'demo-lupo.firebaseapp.com',
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-lupo',
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || undefined,
    });
  auth = initializeAuth(app, { persistence: inMemoryPersistence });
  if (process.env.NEXT_PUBLIC_USE_EMULATORS === 'true') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  return auth;
}
