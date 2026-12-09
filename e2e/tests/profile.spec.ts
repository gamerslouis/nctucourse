import { test, expect, captureGoogleBegin } from './fixtures';

test.describe('logged-in user', () => {
  test('landing page for a logged-in user hides the login box and shows the profile menu', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '交大課程助理', level: 3 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'e2e_user' })).toBeVisible(); // navbar profile, no nickname yet
    await expect(page.getByRole('link', { name: '單一入口帳號登入' })).toHaveCount(0);
    await expect(page.getByText('E2E 測試公告')).toBeVisible();
  });

  test('bulletin with content expands to markdown', async ({ page }) => {
    await page.goto('/');
    await page.getByText('E2E 測試公告').click();
    await expect(page.getByText('公告內文')).toBeVisible();
    await expect(page.locator('strong', { hasText: '粗體' })).toBeVisible();
  });

  test('changing the nickname on /profile persists across reload and shows in the navbar', async ({ page, api }) => {
    await page.goto('/profile');
    await expect(page.getByText('使用者資料')).toBeVisible();
    await expect(page.getByText('e2e_user').first()).toBeVisible();

    const row = page.getByText('暱稱：').locator('..');
    await row.locator('svg').click(); // pencil icon (no accessible name)
    await row.getByRole('textbox').fill('小明同學');
    await row.getByRole('textbox').press('Enter');
    await expect(row.getByText('小明同學')).toBeVisible();
    await expect(page.getByRole('button', { name: '小明同學' })).toBeVisible(); // navbar now shows nickname
    await expect.poll(async () => (await (await api.get('/api/accounts/me/')).json()).nickname).toBe('小明同學');

    await page.reload();
    await expect(page.getByRole('button', { name: '小明同學' })).toBeVisible();
    await expect(page.getByText('暱稱：').locator('..').getByText('小明同學')).toBeVisible();

    // edit again using the check button instead of Enter
    const row2 = page.getByText('暱稱：').locator('..');
    await row2.locator('svg').click();
    await row2.getByRole('textbox').fill('');
    await row2.locator('svg').click();
    await expect(page.getByRole('button', { name: 'e2e_user' })).toBeVisible(); // empty nickname -> username again
    await expect.poll(async () => (await (await api.get('/api/accounts/me/')).json()).nickname).toBe('');
  });

  // See the matching test in anonymous.spec.ts.
  test('Google bind button on /profile sends a POST to the OAuth begin endpoint', async ({ page, context }) => {
    await context.addCookies([{ name: 'csrftoken', value: 'e2e-token', url: 'http://127.0.0.1' }]);
    const methods = await captureGoogleBegin(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: '綁定Google帳號' }).click();
    await expect.poll(() => methods.length).toBeGreaterThan(0);
    expect(methods).toEqual(['POST']);
    expect(methods.bodies[0]).toContain('csrfmiddlewaretoken=e2e-token');
  });
});
