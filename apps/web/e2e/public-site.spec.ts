import { expect, test } from '@playwright/test';

const ADMIN = { email: 'admin@talea.test', password: 'admin12345' };

test('anyone can browse listings and open one without an account', async ({ page, request }) => {
  // There are no demo listings: the admin publishes one through the API first.
  const login = await request.post('/api/auth/session', { data: ADMIN });
  expect(login.ok()).toBeTruthy();
  await request.post('/api/admin/listings', {
    data: {
      title: 'برنامج التدريب التعاوني — اختبار',
      organisation: 'جهة الاختبار',
      type: 'coop',
      city: 'Riyadh',
      description: 'فرصة تدريب تعاوني لاختبار تصفّح الموقع دون حساب.',
      deadline: '',
    },
  });
  await request.delete('/api/auth/session');

  await page.goto('/');

  await expect(page.getByRole('heading', { name: /كل فرص التدريب التعاوني/ })).toBeVisible();
  // No sign-in button in the header for visitors.
  await expect(page.locator('header').getByRole('link', { name: 'تسجيل الدخول' })).toHaveCount(0);

  await page.locator('a.card__title').first().click();
  await expect(page.getByText('آخر موعد للتقديم')).toBeVisible();
  await expect(page.getByText(/السنوات المؤهلة/)).toHaveCount(0);
});

test('the admin signs in from the footer link and manages listings', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'دخول المشرف' }).click();

  await page.getByLabel('البريد الإلكتروني').fill(ADMIN.email);
  await page.getByLabel('كلمة المرور').fill(ADMIN.password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();

  await expect(page.getByRole('heading', { name: /جميع الفرص في مكان واحد/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'دخول المشرف' })).toHaveCount(0);
});

test('the footer opens the about page and a contact email', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');

  await expect(footer.getByRole('link', { name: 'تواصل معنا' })).toHaveAttribute(
    'href',
    /^mailto:talea\.coop\.gdp@gmail\.com/,
  );

  await footer.getByRole('link', { name: 'عن طليعة' }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { name: 'كيف تُحدَّث الفرص؟' })).toBeVisible();
  await expect(page.getByText(/نموذج أولي/)).toHaveCount(0);
});

test('there is no tracker or registration any more', async ({ page }) => {
  await page.goto('/tracker');
  await expect(page.getByRole('heading', { name: 'الصفحة غير موجودة' })).toBeVisible();

  const register = await page.request.post('/api/auth/register', {
    data: { name: 'x', email: 'x@y.test', password: '12345678' },
  });
  expect(register.status()).toBe(404);
});
