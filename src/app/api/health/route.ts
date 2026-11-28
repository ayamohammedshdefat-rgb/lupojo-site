import { connection } from 'next/server';
import type * as AdminSdk from '@/server/firebase-admin';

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
 * The Admin SDK is imported lazily so a module-load failure (e.g. an unsupported Node version)
 * is reported here instead of crashing the route.
 */
export async function GET() {
  await connection();
  const env = {
    node: process.version,
    clientEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    privateKeyBase64: Boolean(process.env.FIREBASE_PRIVATE_KEY_BASE64),
    privateKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
  };
  const holder: { sdk?: typeof AdminSdk } = {};
  const load = await check(async () => {
    holder.sdk = await import('@/server/firebase-admin');
  });
  const admin = holder.sdk ?? null;
  const firestore = admin ? await check(() => admin.adminDb().doc('settings/site').get()) : load;
  const auth = admin ? await check(() => admin.adminAuth().listUsers(1)) : load;
  const ok = load.ok && firestore.ok && auth.ok;
  return Response.json(
    { ok, env: { ...env, project: admin?.PROJECT_ID ?? null }, load, firestore, auth },
    { status: ok ? 200 : 500, headers: { 'Cache-Control': 'no-store' } },
  );
}
