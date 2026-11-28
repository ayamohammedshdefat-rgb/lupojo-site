'use server';
import 'server-only';

import { updateTag } from 'next/cache';
import { FieldValue } from 'firebase-admin/firestore';
import { itemInputSchema, type ItemInput } from '@/schemas/menu';
import { itemIdSchema } from '@/schemas/admin';
import { availabilitySchema, visibilitySchema } from '@/schemas/common';
import { writeAudit } from '../audit';
import { adminDb } from '../firebase-admin';
import { deleteStorageFile } from '../images';
import { requireOwner, requireStaff } from '../session';
import { TAGS } from '../tags';

export type ActionResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

const UNEXPECTED = 'حدث خطأ غير متوقع، حاول مرة أخرى.';
const NOT_FOUND = 'هذا الصنف لم يعد موجودًا.';

/** zod path -> form field name (prices.0.amountFils -> prices.0.amount). */
function fieldName(path: PropertyKey[]): string {
  return path.map((p) => (p === 'amountFils' ? 'amount' : String(p))).join('.');
}

async function nextOrder(sectionId: string): Promise<number> {
  // Single-field query + in-memory max (no composite index needed).
  const snap = await adminDb().collection('items').where('sectionId', '==', sectionId).get();
  return snap.docs.reduce((max, d) => Math.max(max, Number(d.get('order')) || 0), 0) + 1;
}

/** A free slug: the requested one, or the same with -2, -3... */
async function uniqueSlug(base: string, selfId: string | null): Promise<string> {
  const items = adminDb().collection('items');
  for (let n = 1; n < 50; n++) {
    const candidate = n === 1 ? base : `${base.slice(0, 56)}-${n}`;
    const snap = await items.where('slug', '==', candidate).get();
    if (snap.docs.every((d) => d.id === selfId)) return candidate;
  }
  return `${base.slice(0, 50)}-${Date.now().toString(36)}`;
}

/** Old Storage-backed photos are removed when replaced (Firestore media is content-addressed and tiny). */
async function dropReplacedImage(prev: unknown, next: ItemInput['image']) {
  const prevPath = prev && typeof prev === 'object' ? (prev as { path?: unknown }).path : undefined;
  if (typeof prevPath === 'string' && prevPath !== next?.path) await deleteStorageFile(prevPath);
}

/** Creates (id = null) or updates an item. Ingredients, prices and photo are owner content. */
export async function saveItem(raw: ItemInput, id: string | null): Promise<ActionResult<{ id: string; slug: string }>> {
  const staff = await requireStaff();
  if (id !== null && !itemIdSchema.safeParse(id).success) return { ok: false, message: NOT_FOUND };

  const parsed = itemInputSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = fieldName(issue.path);
      fieldErrors[key] ??= issue.message;
    }
    return { ok: false, message: 'راجع الحقول المظللة.', fieldErrors };
  }
  const input = parsed.data;

  try {
    const db = adminDb();
    const section = await db.doc(`sections/${input.sectionId}`).get();
    if (!section.exists) return { ok: false, message: 'القسم غير موجود.', fieldErrors: { sectionId: 'اختر القسم' } };

    const ref = id ? db.doc(`items/${id}`) : db.collection('items').doc();
    const prev = id ? await ref.get() : null;
    if (id && !prev?.exists) return { ok: false, message: NOT_FOUND };

    const slug = await uniqueSlug(input.slug, ref.id);
    const sectionChanged = !prev || prev.get('sectionId') !== input.sectionId;
    const now = FieldValue.serverTimestamp();
    const optional = <T>(v: T | undefined) => (v === undefined ? FieldValue.delete() : v);

    await ref.set(
      {
        sectionId: input.sectionId,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        slug,
        taglineAr: optional(input.taglineAr),
        taglineEn: optional(input.taglineEn),
        descriptionAr: optional(input.descriptionAr),
        descriptionEn: optional(input.descriptionEn),
        ingredients: input.ingredients,
        prices: input.prices.map((p) => ({
          ...(p.labelAr ? { labelAr: p.labelAr } : {}),
          ...(p.labelEn ? { labelEn: p.labelEn } : {}),
          amountFils: p.amountFils,
        })),
        calories: optional(input.calories),
        badges: input.badges,
        icon: input.icon,
        image: optional(input.image),
        featured: input.featured,
        visibility: input.visibility,
        availability: input.availability,
        unavailableNote: optional(input.availability === 'unavailable' ? input.unavailableNote : undefined),
        ...(sectionChanged ? { order: await nextOrder(input.sectionId) } : {}),
        ...(prev ? {} : { archived: false, createdAt: now, createdBy: staff.uid }),
        updatedAt: now,
        updatedBy: staff.uid,
      },
      { merge: true },
    );
    if (prev) await dropReplacedImage(prev.get('image'), input.image);

    updateTag(TAGS.menu);
    await writeAudit(staff, prev ? 'item.update' : 'item.create', { type: 'item', id: ref.id }, input.nameAr);
    return { ok: true, id: ref.id, slug };
  } catch (err) {
    console.error('saveItem failed', err instanceof Error ? err.message : 'unknown');
    return { ok: false, message: UNEXPECTED };
  }
}

async function patchItem(
  id: string,
  patch: Record<string, unknown>,
  action: 'item.visibility' | 'item.availability' | 'item.archive' | 'item.restore',
): Promise<ActionResult> {
  const staff = await requireStaff();
  if (!itemIdSchema.safeParse(id).success) return { ok: false, message: NOT_FOUND };
  try {
    const ref = adminDb().doc(`items/${id}`);
    const snap = await ref.get();
    if (!snap.exists) return { ok: false, message: NOT_FOUND };
    await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp(), updatedBy: staff.uid });
    updateTag(TAGS.menu);
    await writeAudit(staff, action, { type: 'item', id }, String(snap.get('nameAr') ?? ''));
    return { ok: true };
  } catch (err) {
    console.error('patchItem failed', err instanceof Error ? err.message : 'unknown');
    return { ok: false, message: UNEXPECTED };
  }
}

export async function setItemVisibility(id: string, visibility: 'visible' | 'hidden'): Promise<ActionResult> {
  if (!visibilitySchema.safeParse(visibility).success) return { ok: false, message: UNEXPECTED };
  return patchItem(id, { visibility }, 'item.visibility');
}

export async function setItemAvailability(id: string, availability: 'available' | 'unavailable'): Promise<ActionResult> {
  if (!availabilitySchema.safeParse(availability).success) return { ok: false, message: UNEXPECTED };
  return patchItem(
    id,
    availability === 'available' ? { availability, unavailableNote: FieldValue.delete() } : { availability },
    'item.availability',
  );
}

/** Archive hides an item everywhere but keeps it (and its ratings) for a later restore. */
export async function setItemArchived(id: string, archived: boolean): Promise<ActionResult> {
  return patchItem(
    id,
    archived ? { archived: true, archivedAt: FieldValue.serverTimestamp() } : { archived: false, archivedAt: FieldValue.delete() },
    archived ? 'item.archive' : 'item.restore',
  );
}

/** Permanent delete (owner only): the item, its stats, and its reviews with their private contacts. */
export async function deleteItem(id: string): Promise<ActionResult> {
  const staff = await requireOwner();
  if (!itemIdSchema.safeParse(id).success) return { ok: false, message: NOT_FOUND };
  try {
    const db = adminDb();
    const ref = db.doc(`items/${id}`);
    const snap = await ref.get();
    if (!snap.exists) return { ok: true };
    const reviews = await db.collection('reviews').where('itemId', '==', id).get();

    const refs = [
      ...reviews.docs.flatMap((d) => [d.ref, db.doc(`reviewContacts/${d.id}`)]),
      db.doc(`itemStats/${id}`),
      ref,
    ];
    for (let i = 0; i < refs.length; i += 400) {
      const batch = db.batch();
      for (const r of refs.slice(i, i + 400)) batch.delete(r);
      await batch.commit();
    }
    await dropReplacedImage(snap.get('image'), undefined);

    updateTag(TAGS.menu);
    updateTag(TAGS.reviews(id));
    await writeAudit(staff, 'item.delete', { type: 'item', id }, String(snap.get('nameAr') ?? ''));
    return { ok: true };
  } catch (err) {
    console.error('deleteItem failed', err instanceof Error ? err.message : 'unknown');
    return { ok: false, message: UNEXPECTED };
  }
}
