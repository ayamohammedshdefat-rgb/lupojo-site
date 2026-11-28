import 'server-only';
import { adminAuth, adminDb } from '../firebase-admin';
import { isStaffRole, requireOwner, requireStaff, type StaffRole } from '../session';
import { average } from '../stats';
import { mapItem, mapSection, mapSettings, mapStats, toISO } from './mappers';
import type { Item, Section, SiteSettings } from '@/types/menu';

/**
 * Dashboard reads: always fresh (no 'use cache'), always behind requireStaff().
 * Unlike the public repo, these include hidden and archived items.
 */

export type AdminItem = Item & { ratingCount: number; ratingAvg: number };
export type AdminMenu = { sections: Section[]; items: AdminItem[] };

export async function getAdminMenu(): Promise<AdminMenu> {
  await requireStaff();
  const db = adminDb();
  const [sectionsSnap, itemsSnap, statsSnap] = await Promise.all([
    db.collection('sections').orderBy('order').get(),
    db.collection('items').orderBy('order').get(),
    db.collection('itemStats').get(),
  ]);
  const stats = new Map(statsSnap.docs.map((d) => [d.id, mapStats(d.data())]));
  return {
    sections: sectionsSnap.docs.map((d) => mapSection(d.id, d.data())),
    items: itemsSnap.docs.map((d) => {
      const item = mapItem(d.id, d.data());
      const s = stats.get(d.id);
      return { ...item, ratingCount: s?.count ?? 0, ratingAvg: s ? average(s) : 0 };
    }),
  };
}

export async function getAdminSections(): Promise<Section[]> {
  await requireStaff();
  const snap = await adminDb().collection('sections').orderBy('order').get();
  return snap.docs.map((d) => mapSection(d.id, d.data()));
}

export async function getAdminItem(id: string): Promise<Item | null> {
  await requireStaff();
  if (!/^[\w-]{1,128}$/.test(id)) return null;
  const snap = await adminDb().doc(`items/${id}`).get();
  return snap.exists ? mapItem(snap.id, snap.data() ?? {}) : null;
}

export type CommentStatus = 'pending' | 'approved' | 'rejected';
export const COMMENT_STATUSES: readonly CommentStatus[] = ['pending', 'approved', 'rejected'];

export type AdminComment = {
  id: string;
  itemId: string;
  itemName: string;
  itemSlug: string | null;
  displayName: string;
  rating: number;
  comment: string;
  status: CommentStatus;
  createdAt: string | null;
};

const COMMENTS_LIMIT = 200;

/**
 * Customer comments by moderation status, newest first. Single-field query (no composite index
 * needed) sorted in memory: fine at a restaurant's volume.
 */
export async function getAdminComments(status: CommentStatus): Promise<AdminComment[]> {
  await requireStaff();
  const db = adminDb();
  const [reviewsSnap, itemsSnap] = await Promise.all([
    db.collection('reviews').where('commentStatus', '==', status).get(),
    db.collection('items').get(),
  ]);
  const items = new Map(itemsSnap.docs.map((d) => [d.id, d.data()]));
  return reviewsSnap.docs
    .map((d) => {
      const r = d.data();
      const item = items.get(String(r.itemId));
      return {
        id: d.id,
        itemId: String(r.itemId ?? ''),
        itemName: typeof item?.nameAr === 'string' ? item.nameAr : 'صنف محذوف',
        itemSlug: typeof item?.slug === 'string' ? item.slug : null,
        displayName: typeof r.displayName === 'string' ? r.displayName : '',
        rating: typeof r.rating === 'number' ? r.rating : 0,
        comment: typeof r.comment === 'string' ? r.comment : '',
        status,
        createdAt: toISO(r.updatedAt) ?? toISO(r.createdAt),
      };
    })
    .filter((c) => c.comment)
    .sort((a, b) => ((a.createdAt ?? '') < (b.createdAt ?? '') ? 1 : -1))
    .slice(0, COMMENTS_LIMIT);
}

export async function getPendingCount(): Promise<number> {
  await requireStaff();
  const snap = await adminDb().collection('reviews').where('commentStatus', '==', 'pending').count().get();
  return snap.data().count;
}

export type TeamMember = {
  uid: string;
  email: string;
  role: StaffRole;
  disabled: boolean;
  lastSignIn: string | null;
  isSelf: boolean;
};

/** Dashboard members (Auth users with an owner/staff claim). Owner only. */
export async function getTeam(): Promise<TeamMember[]> {
  const me = await requireOwner();
  const members: TeamMember[] = [];
  let pageToken: string | undefined;
  do {
    const page = await adminAuth().listUsers(1000, pageToken);
    for (const u of page.users) {
      const role = u.customClaims?.role;
      if (!isStaffRole(role)) continue;
      members.push({
        uid: u.uid,
        email: u.email ?? '',
        role,
        disabled: u.disabled,
        lastSignIn: u.metadata.lastSignInTime ? new Date(u.metadata.lastSignInTime).toISOString() : null,
        isSelf: u.uid === me.uid,
      });
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return members.sort((a, b) => (a.role === b.role ? a.email.localeCompare(b.email) : a.role === 'owner' ? -1 : 1));
}

export async function getAdminSettings(): Promise<SiteSettings> {
  await requireStaff();
  const snap = await adminDb().doc('settings/site').get();
  return mapSettings(snap.data());
}
