import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { adminAuth } from './firebase-admin';

/**
 * Dashboard sessions: Firebase Auth session cookies (httpOnly), created by
 * POST /api/auth/session from a fresh ID token and verified here with revocation checks.
 * The role comes from the `role` custom claim (owner | staff), set with `npm run set-role`.
 */
export const SESSION_COOKIE = '__session';
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 5;

export type StaffRole = 'owner' | 'staff';
export type Staff = { uid: string; email: string; role: StaffRole };

export const isStaffRole = (v: unknown): v is StaffRole => v === 'owner' || v === 'staff';

/** The signed-in dashboard user, or null. Deduplicated per request. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  // Session checks compare token times with the clock: always request-time, never prerendered.
  await connection();
  if (!value) return null;
  try {
    const token = await adminAuth().verifySessionCookie(value, true);
    if (!isStaffRole(token.role)) return null;
    return { uid: token.uid, email: token.email ?? '', role: token.role };
  } catch {
    return null;
  }
});

/** Data Access Layer guard: every dashboard read and mutation calls this first. */
export async function requireStaff(): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect('/admin/login');
  return staff;
}

export async function requireOwner(): Promise<Staff> {
  const staff = await requireStaff();
  if (staff.role !== 'owner') redirect('/admin');
  return staff;
}
