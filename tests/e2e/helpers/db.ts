/**
 * E2E fixtures: read/write the Firebase emulators directly with the Admin SDK.
 * Never points at production (project demo-lupo + emulator hosts are forced here).
 */
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { APIRequestContext, Page } from '@playwright/test';

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
process.env.METADATA_SERVER_DETECTION ||= 'none';

let db: Firestore | null = null;
export function testDb(): Firestore {
  if (!db) {
    const app = getApps().find((a) => a.name === 'e2e') ?? initializeApp({ projectId: 'demo-lupo' }, 'e2e');
    db = getFirestore(app);
  }
  return db;
}

export type DbItem = {
  id: string;
  slug: string;
  sectionId: string;
  nameAr: string;
  nameEn: string;
  prices: { labelAr?: string; amountFils: number }[];
  visibility: string;
  availability: string;
};
export type DbSection = { id: string; slug: string; nameAr: string; visibility: string };

export async function visibleItems(): Promise<DbItem[]> {
  const [sections, items] = await Promise.all([
    testDb().collection('sections').get(),
    testDb().collection('items').orderBy('order').get(),
  ]);
  const visibleSections = new Set(sections.docs.filter((d) => d.get('visibility') === 'visible').map((d) => d.id));
  return items.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<DbItem, 'id'>) }))
    .filter((i) => i.visibility === 'visible' && visibleSections.has(i.sectionId));
}

export async function itemBySlug(slug: string): Promise<DbItem> {
  const snap = await testDb().collection('items').where('slug', '==', slug).limit(1).get();
  const doc = snap.docs[0];
  if (!doc) throw new Error(`no item ${slug}`);
  return { id: doc.id, ...(doc.data() as Omit<DbItem, 'id'>) };
}

export async function sectionBySlug(slug: string): Promise<DbSection> {
  const snap = await testDb().collection('sections').where('slug', '==', slug).limit(1).get();
  const doc = snap.docs[0];
  if (!doc) throw new Error(`no section ${slug}`);
  return { id: doc.id, ...(doc.data() as Omit<DbSection, 'id'>) };
}

export async function updateItem(slug: string, data: Record<string, unknown>) {
  const item = await itemBySlug(slug);
  await testDb().doc(`items/${item.id}`).update(data);
}

export async function updateSection(slug: string, data: Record<string, unknown>) {
  const section = await sectionBySlug(slug);
  await testDb().doc(`sections/${section.id}`).update(data);
}

/**
 * Expires the app's cached menu so the next request reads the fixture, then warms the affected
 * prerendered pages (ISR serves one stale render while it regenerates in the background).
 */
export async function revalidate(request: APIRequestContext, tags: string[] = ['menu'], warm: string[] = ['/']) {
  const res = await request.post('/api/test/revalidate', { data: { tags } });
  if (!res.ok()) throw new Error(`revalidate failed: ${res.status()}`);
  for (const path of warm) await request.get(path);
  await new Promise((r) => setTimeout(r, 400));
  for (const path of warm) await request.get(path);
}

/** Navigates and waits until React has hydrated (clicks before that would do native navigations). */
export async function gotoReady(page: Page, url: string) {
  const res = await page.goto(url);
  await page.waitForSelector('html[data-hydrated]', { state: 'attached' });
  return res;
}

/** Puts every item and section back to visible + available. */
export async function restoreMenu(request: APIRequestContext) {
  const [sections, items] = await Promise.all([testDb().collection('sections').get(), testDb().collection('items').get()]);
  const batch = testDb().batch();
  sections.docs.forEach((d) => batch.update(d.ref, { visibility: 'visible' }));
  items.docs.forEach((d) => batch.update(d.ref, { visibility: 'visible', availability: 'available', unavailableNote: null }));
  await batch.commit();
  await revalidate(request);
}

/** Emulator owner account for dashboard tests (created on demand, role claim set). */
export const TEST_OWNER = { email: 'owner@lupo.test', password: 'lupo-owner-123' } as const;

export async function ensureOwner() {
  const { getAuth } = await import('firebase-admin/auth');
  testDb(); // initializes the 'e2e' app
  const auth = getAuth(getApps().find((a) => a.name === 'e2e'));
  const user = await auth.getUserByEmail(TEST_OWNER.email).catch(() => null);
  const uid = user?.uid ?? (await auth.createUser({ email: TEST_OWNER.email, password: TEST_OWNER.password, emailVerified: true })).uid;
  await auth.setCustomUserClaims(uid, { role: 'owner' });
}

/** Signs in through the real dashboard form (client SDK -> session cookie). */
export async function signIn(page: Page, email: string, password: string) {
  await gotoReady(page, '/admin/login');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/admin$/);
  await page.waitForSelector('html[data-hydrated]', { state: 'attached' });
}

export async function signInAsOwner(page: Page) {
  await ensureOwner();
  await signIn(page, TEST_OWNER.email, TEST_OWNER.password);
}

/** Removes an emulator Auth account if it exists (test cleanup). */
export async function deleteAuthUser(email: string) {
  const { getAuth } = await import('firebase-admin/auth');
  testDb();
  const auth = getAuth(getApps().find((a) => a.name === 'e2e'));
  const user = await auth.getUserByEmail(email).catch(() => null);
  if (user) await auth.deleteUser(user.uid);
}

export const formatJD = (fils: number) => {
  const v = fils / 1000;
  const s = v.toFixed(3).replace(/0$/, '');
  return `${s} JD`;
};
