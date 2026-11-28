'use server';
import 'server-only';

import { updateTag } from 'next/cache';
import { FieldValue } from 'firebase-admin/firestore';
import { adminSettingsSchema, type AdminSettingsInput } from '@/schemas/admin';
import { writeAudit } from '../audit';
import { adminDb } from '../firebase-admin';
import { requireOwner } from '../session';
import { TAGS } from '../tags';
import type { ActionResult } from './admin-items';

/** Social profile links and the map location (shown in the menu footer), and the comment auto-approve switch. */
export async function saveSettings(raw: AdminSettingsInput): Promise<ActionResult<{ mapsUrl?: string }>> {
  const staff = await requireOwner();
  const parsed = adminSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.map(String).join('.')] ??= issue.message;
    return { ok: false, message: 'راجع الحقول المظللة.', fieldErrors };
  }
  const { social, mapsUrl, autoApproveComments } = parsed.data;

  try {
    await adminDb()
      .doc('settings/site')
      .set(
        {
          social: {
            facebook: social.facebook ?? FieldValue.delete(),
            instagram: social.instagram ?? FieldValue.delete(),
          },
          location: { mapsUrl: mapsUrl ?? FieldValue.delete() },
          reviews: { autoApproveComments },
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: staff.uid,
        },
        { merge: true },
      );
    updateTag(TAGS.settings);
    updateTag(TAGS.menu);
    await writeAudit(staff, 'settings.update', { type: 'settings', id: 'site' }, 'social, location, reviews');
    return { ok: true, mapsUrl };
  } catch (err) {
    console.error('saveSettings failed', err instanceof Error ? err.message : 'unknown');
    return { ok: false, message: 'حدث خطأ غير متوقع، حاول مرة أخرى.' };
  }
}
