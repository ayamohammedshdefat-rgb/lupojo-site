'use server';
import 'server-only';

import { teamMemberSchema, teamRoleChangeSchema, type TeamMemberInput, type TeamRoleChange } from '@/schemas/admin';
import { writeAudit } from '../audit';
import { adminAuth } from '../firebase-admin';
import { isStaffRole, requireOwner } from '../session';
import type { ActionResult } from './admin-items';

const UNEXPECTED = 'حدث خطأ غير متوقع، حاول مرة أخرى.';

type AuthError = { code?: string };
const codeOf = (err: unknown) => (err && typeof err === 'object' ? ((err as AuthError).code ?? '') : '');

/** Counts accounts holding the owner role (so the last owner can never be removed or demoted). */
async function ownerCount(): Promise<number> {
  let count = 0;
  let pageToken: string | undefined;
  do {
    const page = await adminAuth().listUsers(1000, pageToken);
    count += page.users.filter((u) => u.customClaims?.role === 'owner').length;
    pageToken = page.pageToken;
  } while (pageToken);
  return count;
}

/**
 * Gives dashboard access to an email. Existing Firebase accounts just get the role; new ones are
 * created with the password the owner chose (they sign in with it, and can be given a new one later).
 */
export async function addTeamMember(raw: TeamMemberInput): Promise<ActionResult<{ created: boolean }>> {
  const owner = await requireOwner();
  const parsed = teamMemberSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.map(String).join('.')] ??= issue.message;
    return { ok: false, message: 'راجع الحقول المظللة.', fieldErrors };
  }
  const { email, role, password } = parsed.data;

  try {
    const auth = adminAuth();
    let user = await auth.getUserByEmail(email).catch((err: unknown) => {
      if (codeOf(err) === 'auth/user-not-found') return null;
      throw err;
    });
    let created = false;
    if (!user) {
      if (!password) {
        return {
          ok: false,
          message: 'لا يوجد حساب بهذا البريد بعد. اكتب كلمة مرور لإنشائه.',
          fieldErrors: { password: 'مطلوبة لإنشاء حساب جديد' },
        };
      }
      user = await auth.createUser({ email, password, emailVerified: false });
      created = true;
    } else if (isStaffRole(user.customClaims?.role)) {
      return { ok: false, message: 'هذا البريد لديه صلاحية دخول للوحة مسبقًا.', fieldErrors: { email: 'موجود في الفريق' } };
    }

    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), role });
    await auth.revokeRefreshTokens(user.uid);
    await writeAudit(owner, 'team.add', { type: 'user', id: user.uid }, `${role}${created ? ' (new account)' : ''}`);
    return { ok: true, created };
  } catch (err) {
    const code = codeOf(err);
    if (code === 'auth/invalid-password') {
      return { ok: false, message: 'كلمة المرور ضعيفة.', fieldErrors: { password: 'كلمة المرور 8 أحرف على الأقل' } };
    }
    if (code === 'auth/invalid-email') {
      return { ok: false, message: 'البريد غير صحيح.', fieldErrors: { email: 'أدخل بريدًا إلكترونيًا صحيحًا' } };
    }
    console.error('addTeamMember failed', code || (err instanceof Error ? err.message : 'unknown'));
    return { ok: false, message: UNEXPECTED };
  }
}

/** Changes a member's role, or removes dashboard access ('none'). Never touches the caller's own role. */
export async function setTeamRole(raw: TeamRoleChange): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsed = teamRoleChangeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: UNEXPECTED };
  const { uid, role } = parsed.data;
  if (uid === owner.uid) return { ok: false, message: 'لا يمكنك تغيير صلاحيتك بنفسك. اطلب ذلك من مالك آخر.' };

  try {
    const auth = adminAuth();
    const user = await auth.getUser(uid);
    const current = user.customClaims?.role;
    if (current === 'owner' && role !== 'owner' && (await ownerCount()) <= 1) {
      return { ok: false, message: 'يجب أن يبقى مالك واحد على الأقل.' };
    }
    const claims = { ...(user.customClaims ?? {}) } as Record<string, unknown>;
    if (role === 'none') delete claims.role;
    else claims.role = role;
    await auth.setCustomUserClaims(uid, claims);
    // Ends their current sessions so the new role (or the removal) applies right away.
    await auth.revokeRefreshTokens(uid);
    await writeAudit(owner, role === 'none' ? 'team.remove' : 'team.role', { type: 'user', id: uid }, role);
    return { ok: true };
  } catch (err) {
    if (codeOf(err) === 'auth/user-not-found') return { ok: false, message: 'هذا الحساب لم يعد موجودًا.' };
    console.error('setTeamRole failed', codeOf(err) || (err instanceof Error ? err.message : 'unknown'));
    return { ok: false, message: UNEXPECTED };
  }
}
