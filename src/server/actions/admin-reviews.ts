'use server';
import 'server-only';

import { updateTag } from 'next/cache';
import { FieldValue } from 'firebase-admin/firestore';
import { moderationSchema, type ModerationInput } from '@/schemas/admin';
import { writeAudit } from '../audit';
import { adminDb } from '../firebase-admin';
import { mapStats } from '../repos/mappers';
import { requireStaff } from '../session';
import { approvedDelta } from '../stats';
import { TAGS } from '../tags';
import type { ActionResult } from './admin-items';

/**
 * Approves or rejects a customer comment. Only approved comments are public; the item's
 * approved-comment counter moves in the same transaction. Stars always count either way.
 */
export async function moderateComment(raw: ModerationInput): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = moderationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'طلب غير صالح.' };
  const { reviewId, status } = parsed.data;

  try {
    const db = adminDb();
    const reviewRef = db.doc(`reviews/${reviewId}`);
    const itemId = await db.runTransaction(async (tx) => {
      const review = await tx.get(reviewRef);
      if (!review.exists) return null;
      const itemId = String(review.get('itemId'));
      const prevStatus = review.get('commentStatus');
      if (prevStatus === status || !review.get('comment')) return itemId;
      const statsRef = db.doc(`itemStats/${itemId}`);
      const stats = mapStats((await tx.get(statsRef)).data());
      const approvedComments = Math.max(
        0,
        stats.approvedComments + approvedDelta(prevStatus === 'approved', status === 'approved'),
      );
      tx.update(reviewRef, {
        commentStatus: status,
        moderatedBy: staff.uid,
        moderatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(statsRef, { approvedComments }, { merge: true });
      return itemId;
    });
    if (!itemId) return { ok: false, message: 'هذا التعليق لم يعد موجودًا.' };

    updateTag(TAGS.reviews(itemId));
    updateTag(TAGS.menu);
    await writeAudit(staff, 'review.moderate', { type: 'review', id: reviewId }, status);
    return { ok: true };
  } catch (err) {
    console.error('moderateComment failed', err instanceof Error ? err.message : 'unknown');
    return { ok: false, message: 'حدث خطأ غير متوقع، حاول مرة أخرى.' };
  }
}
