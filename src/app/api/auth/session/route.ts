import { cookies } from 'next/headers';
import { z } from 'zod';
import { adminAuth } from '@/server/firebase-admin';
import { writeAudit } from '@/server/audit';
import { isSameOrigin as sameOrigin } from '@/server/http';
import { getStaff, isStaffRole, SESSION_COOKIE, SESSION_MAX_AGE_S } from '@/server/session';

const bodySchema = z.object({ idToken: z.string().min(20).max(8192) });

/**
 * Exchanges a fresh Firebase ID token for an httpOnly session cookie.
 * Only accounts with the owner/staff claim get a session; everyone else is refused.
 */
export async function POST(request: Request) {
  try {
    return await createSession(request);
  } catch (err) {
    // Server-side failure (e.g. Firebase unreachable): a JSON code instead of an HTML 500.
    console.error('session create failed', err instanceof Error ? err.message.split('\n')[0] : 'unknown');
    return Response.json({ code: 'server_error' }, { status: 500 });
  }
}

async function createSession(request: Request) {
  if (!sameOrigin(request)) return Response.json({ code: 'forbidden' }, { status: 403 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ code: 'bad_request' }, { status: 400 });

  const auth = adminAuth();
  let decoded;
  try {
    decoded = await auth.verifyIdToken(parsed.data.idToken, true);
  } catch {
    return Response.json({ code: 'invalid_token' }, { status: 401 });
  }
  // A session is minted only from a sign-in that just happened.
  if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
    return Response.json({ code: 'stale_login' }, { status: 401 });
  }
  if (!isStaffRole(decoded.role)) return Response.json({ code: 'no_role' }, { status: 403 });

  const sessionCookie = await auth.createSessionCookie(parsed.data.idToken, { expiresIn: SESSION_MAX_AGE_S * 1000 });
  (await cookies()).set(SESSION_COOKIE, sessionCookie, {
    httpOnly: true,
    secure: new URL(request.url).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_S,
  });
  await writeAudit({ uid: decoded.uid, email: decoded.email ?? '', role: decoded.role }, 'auth.login', {
    type: 'session',
    id: decoded.uid,
  });
  return Response.json({ ok: true, role: decoded.role });
}

/** Signs out: clears the cookie and revokes the user's refresh tokens (all devices). */
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return Response.json({ code: 'forbidden' }, { status: 403 });
  const staff = await getStaff();
  (await cookies()).delete(SESSION_COOKIE);
  if (staff) {
    await adminAuth()
      .revokeRefreshTokens(staff.uid)
      .catch(() => undefined);
    await writeAudit(staff, 'auth.logout', { type: 'session', id: staff.uid });
  }
  return Response.json({ ok: true });
}
