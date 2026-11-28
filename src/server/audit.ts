import 'server-only';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from './firebase-admin';
import type { Staff } from './session';

export type AuditAction =
  | 'auth.login'
  | 'auth.logout'
  | 'item.create'
  | 'item.update'
  | 'item.visibility'
  | 'item.availability'
  | 'item.archive'
  | 'item.restore'
  | 'item.delete'
  | 'media.upload'
  | 'review.moderate'
  | 'settings.update'
  | 'team.add'
  | 'team.role'
  | 'team.remove';

/**
 * Appends one entry to the owner-only audit trail. Never stores customer data
 * (names, phones, comment text): only ids and a short owner-facing summary.
 * Audit failures never block the mutation itself.
 */
export async function writeAudit(
  actor: Pick<Staff, 'uid' | 'email' | 'role'>,
  action: AuditAction,
  target: { type: 'item' | 'review' | 'settings' | 'media' | 'session' | 'user'; id: string },
  summary = '',
): Promise<void> {
  try {
    await adminDb()
      .collection('auditLog')
      .add({
        at: FieldValue.serverTimestamp(),
        uid: actor.uid,
        email: actor.email,
        role: actor.role,
        action,
        targetType: target.type,
        targetId: target.id,
        summary: summary.slice(0, 200),
      });
  } catch (err) {
    console.error('audit write failed', err instanceof Error ? err.message : 'unknown');
  }
}
