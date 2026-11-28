import { connection } from 'next/server';
import { adminAuth, adminDb, PROJECT_ID, USE_EMULATORS } from '@/server/firebase-admin';

type Check = { ok: true } | { ok: false; error: string };

/** Never returns secrets: error class, code and the first line of the message only. */
function describe(err: unknown): string {
  if (!(err instanceof Error)) return 'unknown';
  const code = (err as { code?: unknown }).code;
  const first = err.message.split('\n')[0]?.slice(0, 220) ?? '';
  return [err.name, code !== undefined ? String(code) : null, first].filter(Boolean).join(' | ');
}

async function check(fn: () => Promise<unknown>): Promise<Check> {
  try {
    await fn();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}

/**
 * Runtime health of the server's Firebase access (Firestore read + Auth admin call).
 * Used to diagnose hosting setups where the build works but functions can't reach Firebase.
 */
export async function GET() {
  await connection();
  const env = {
    project: PROJECT_ID,
    emulators: USE_EMULATORS,
    clientEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    privateKeyBase64: Boolean(process.env.FIREBASE_PRIVATE_KEY_BASE64),
    privateKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    node: process.version,
  };
  const firestore = await check(() => adminDb().doc('settings/site').get());
  const auth = await check(() => adminAuth().listUsers(1));
  const ok = firestore.ok && auth.ok;
  return Response.json({ ok, env, firestore, auth }, { status: ok ? 200 : 500, headers: { 'Cache-Control': 'no-store' } });
}
