import { expect, test } from '@playwright/test';
import { FieldValue } from 'firebase-admin/firestore';
import { deleteAuthUser, gotoReady, itemBySlug, signIn, signInAsOwner, testDb } from './helpers/db';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('lupo:intro', 'seen'));
});

test('the dashboard requires a session', async ({ page }) => {
  await page.goto('/admin/comments');
  await expect(page).toHaveURL(/\/admin\/login$/);
  const res = await page.request.post('/api/admin/upload', { multipart: { file: 'x' }, headers: { origin: new URL(page.url()).origin } });
  expect(res.status()).toBe(401);
});

test('owner adds an item with a photo and ingredients, archives, restores and deletes it', async ({ page }, info) => {
  const slug = `e2e-burger-${info.project.name}`;
  await signInAsOwner(page);

  await page.locator('[data-add-item]').click();
  await page.waitForURL(/\/admin\/items\/new$/);
  const form = page.locator('[data-item-form]');
  await form.locator('#f-nameAr').fill('برجر تجريبي');
  await form.locator('#f-nameEn').fill('E2E Burger');
  await form.locator('#f-slug').fill(slug);
  await form.locator('#f-prices-0-amount').fill('٣٫٧٥');
  for (const ing of ['جبنة شيدر', 'مخلل']) {
    await form.locator('[data-ingredient-input]').fill(ing);
    await form.locator('[data-ingredient-input]').press('Enter');
  }
  await expect(form.locator('[data-ingredient]')).toHaveCount(2);
  await form.locator('[data-image-input]').setInputFiles('src/app/icon.png');
  await expect(form.locator('[data-image-preview]')).toHaveAttribute('src', /^\/media\/[a-f0-9]{16}\.webp$/);
  await form.locator('[data-save]').click();
  await page.waitForURL(/\/admin$/);
  await expect(page.locator(`[data-admin-item="${slug}"]`)).toBeVisible();

  // Public detail shows the owner's ingredients and the uploaded photo.
  await expect(async () => {
    await gotoReady(page, `/item/${slug}`);
    await expect(page.locator('h1[data-item-name]')).toHaveText('برجر تجريبي', { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.locator('#ingredients-title ~ ul li')).toHaveText(['جبنة شيدر', 'مخلل']);
  await expect(page.locator('[data-item-detail]')).toContainText('3.75 JD');

  // Archive -> gone from the public menu (404), listed under the archive tab.
  await gotoReady(page, '/admin');
  const row = page.locator(`[data-admin-item="${slug}"]`);
  await row.locator('[data-item-menu]').click();
  await row.locator('[data-archive]').click();
  await expect(row).toHaveCount(0);
  await expect.poll(async () => (await page.request.get(`/item/${slug}`)).status()).toBe(404);
  await gotoReady(page, '/admin?tab=archived');
  await row.locator('[data-item-menu]').click();
  await row.locator('[data-restore]').click();
  await expect(row).toHaveCount(0);
  await expect.poll(async () => (await page.request.get(`/item/${slug}`)).status()).toBe(200);

  // Permanent delete after confirmation.
  await gotoReady(page, '/admin');
  await row.locator('[data-item-menu]').click();
  await row.locator('[data-delete]').click();
  await page.locator('dialog[open] [data-confirm]').click();
  await expect(row).toHaveCount(0);
  await expect.poll(async () => (await page.request.get(`/item/${slug}`)).status()).toBe(404);
  const left = await testDb().collection('items').where('slug', '==', slug).get();
  expect(left.size).toBe(0);
});

test('owner approves and rejects customer comments', async ({ page }, info) => {
  const item = await itemBySlug('single-smash');
  const ids = [`e2e-ok-${info.project.name}`, `e2e-no-${info.project.name}`];
  const texts = [`تعليق مقبول ${info.project.name}`, `تعليق مرفوض ${info.project.name}`];
  for (const [i, id] of ids.entries()) {
    await testDb().doc(`reviews/${id}`).set({
      itemId: item.id,
      rating: 4,
      comment: texts[i],
      displayName: 'زبون ت.',
      commentStatus: 'pending',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await signInAsOwner(page);
  await gotoReady(page, '/admin/comments');
  await page.locator(`[data-admin-comment="${ids[0]}"] [data-approve]`).click();
  await expect(page.locator(`[data-admin-comment="${ids[0]}"]`)).toHaveCount(0);
  await page.locator(`[data-admin-comment="${ids[1]}"] [data-reject]`).click();
  await expect(page.locator(`[data-admin-comment="${ids[1]}"]`)).toHaveCount(0);

  expect((await testDb().doc(`reviews/${ids[0]}`).get()).get('commentStatus')).toBe('approved');
  expect((await testDb().doc(`reviews/${ids[1]}`).get()).get('commentStatus')).toBe('rejected');

  // The item page is ISR: allow one stale render while it regenerates.
  await gotoReady(page, '/item/single-smash');
  const reviews = page.locator('[data-reviews]');
  await expect(async () => {
    await page.reload();
    await expect(reviews).toContainText(texts[0]!, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(reviews).not.toContainText(texts[1]!);
});

test('the menu footer links to the restaurant social profiles', async ({ page }) => {
  await gotoReady(page, '/item/single-smash');
  await expect(page.locator('[data-social="facebook"]')).toHaveAttribute('href', 'https://www.facebook.com/share/1M8XCBAhGC/');
  await expect(page.locator('[data-social="instagram"]')).toHaveAttribute('href', 'https://www.instagram.com/lupo.foodtruck');
  await expect(page.locator('[data-social="instagram"]')).toHaveAttribute('target', '_blank');
});

test('owner assigns a staff admin, who gets limited access until removed', async ({ page, browser }, info) => {
  const email = `staff-${info.project.name}@lupo.test`;
  const password = 'lupo-staff-123';
  await deleteAuthUser(email);

  await signInAsOwner(page);
  await gotoReady(page, '/admin/team');
  await page.locator('#t-email').fill(email);
  await page.locator('#t-role').selectOption('staff');
  await page.locator('#t-password').fill(password);
  await page.locator('[data-team-submit]').click();
  const row = page.locator(`[data-team-member="${email}"]`);
  await expect(row).toBeVisible();
  await expect(row.locator('[data-team-role]')).toHaveValue('staff');

  // The new staff member signs in on another device: items and comments, no team or settings.
  const staff = await browser.newPage({ baseURL: info.project.use.baseURL });
  await staff.addInitScript(() => sessionStorage.setItem('lupo:intro', 'seen'));
  await signIn(staff, email, password);
  await expect(staff.locator('a[href="/admin/comments"]')).toBeVisible();
  await expect(staff.locator('a[href="/admin/team"]')).toHaveCount(0);
  await expect(staff.locator('a[href="/admin/settings"]')).toHaveCount(0);
  await staff.goto('/admin/settings');
  await staff.waitForURL(/\/admin$/);

  // Removing access ends the staff session right away.
  await row.locator('[data-team-remove]').click();
  await page.locator('dialog[open] [data-confirm]').click();
  await expect(row).toHaveCount(0);
  await staff.goto('/admin');
  await staff.waitForURL(/\/admin\/login$/);
  await staff.close();
  await deleteAuthUser(email);
});

test('the menu footer links to the restaurant location on Google Maps', async ({ page }) => {
  await gotoReady(page, '/item/single-smash');
  const link = page.locator('[data-location-link]');
  await expect(link).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=32.3359489,36.1993713');
  await expect(link).toHaveAttribute('target', '_blank');
});
