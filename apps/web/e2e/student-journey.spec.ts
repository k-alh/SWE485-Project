import { expect, test } from '@playwright/test';

const STUDENT = { email: 'student@talea.test', password: 'student12345' };

test('a student saves a listing and moves it to applied', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('البريد الجامعي').fill(STUDENT.email);
  await page.getByLabel('كلمة المرور').fill(STUDENT.password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();

  await expect(page.getByRole('heading', { name: /كل الفرص في مكان واحد/ })).toBeVisible();

  const firstListing = page.locator('a[href^="/listings/"]').first();
  await firstListing.click();

  const save = page.getByRole('button', { name: 'حفظ في متابعتي' });
  await save.click();
  await expect(page.getByRole('link', { name: /في متابعتك/ })).toBeVisible();

  await page.getByRole('link', { name: /في متابعتك/ }).click();
  await expect(page.getByRole('heading', { name: /أين وصل كل طلب/ })).toBeVisible();

  await page.getByRole('button', { name: 'نقل إلى: تم التقديم' }).first().click();

  await expect(page.getByRole('button', { name: 'نقل إلى: مقابلة' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'مرفوض' }).first()).toBeVisible();
});

test('a student cannot skip a stage by editing the request', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('البريد الجامعي').fill(STUDENT.email);
  await page.getByLabel('كلمة المرور').fill(STUDENT.password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  // Wait for the sign-in to land before calling the API with the session cookie.
  await expect(page.getByRole('heading', { name: /كل الفرص في مكان واحد/ })).toBeVisible();

  const tracker = await page.request.get('/api/tracker');
  expect(tracker.ok()).toBeTruthy();
  const { items } = (await tracker.json()) as { items: { id: string; status: string }[] };
  const saved = items.find((entry) => entry.status === 'saved');
  test.skip(!saved, 'no entry left in saved; the first test already advanced it');

  const response = await page.request.patch(`/api/tracker/${saved!.id}`, { data: { to: 'offer' } });
  expect(response.status()).toBe(409);
  const body = (await response.json()) as { error: { code: string; message: string } };
  expect(body.error.code).toBe('INVALID_TRANSITION');
  expect(body.error.message).toContain('applied');
});
