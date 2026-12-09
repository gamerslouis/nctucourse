import { test, expect, routeToAnonymousApi, captureGoogleBegin, SEM } from './fixtures';

// Project "anonymous": the API origin is routed to a second backend with auto-login disabled.
test.beforeEach(async ({ page }) => {
  await routeToAnonymousApi(page);
});

test.describe('anonymous visitor', () => {
  test('landing page renders title, bulletin board and login buttons', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '交大課程助理', level: 3 })).toBeVisible();
    await expect(page.getByText('學生自製的課程管理工具')).toBeVisible();
    await expect(page.getByRole('link', { name: '單一入口帳號登入' })).toHaveAttribute(
      'href',
      /\/api\/accounts\/login\/nycu\/\?mobile=false$/,
    );
    await expect(page.getByRole('button', { name: /使用Google登入/ })).toBeVisible();
    // seeded bulletin from the backend harness
    await expect(page.getByText('E2E 測試公告')).toBeVisible();
    await expect(page.getByRole('heading', { name: '公告欄' })).toBeVisible();
    // not logged in: no profile menu
    await expect(page.getByRole('button', { name: /e2e_user/ })).toHaveCount(0);
  });

  test('tutorial page renders', async ({ page }) => {
    await page.goto('/tutorial');
    await expect(page.getByRole('heading', { name: '使用介紹' })).toBeVisible();
    for (const section of ['登入', '模擬排課', '修課紀錄、GPA計算機', '學分模擬器']) {
      await expect(page.getByRole('heading', { name: section, exact: true })).toBeVisible();
    }
    // all 8 tutorial screenshots are loaded (not broken)
    const imgs = page.getByRole('img');
    await expect(imgs).toHaveCount(8);
    await expect(async () => {
      const broken = await imgs.evaluateAll((els) =>
        (els as HTMLImageElement[]).filter((i) => !i.complete || i.naturalWidth === 0).length);
      expect(broken).toBe(0);
    }).toPass();
  });

  test('protected pages redirect anonymous users to the landing page with a login hint', async ({ page }) => {
    for (const route of [`/simulation?sem=${SEM}`, '/gpa', '/simulator', '/profile']) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/\?info=1$/);
      await expect(page.getByText('請先登入以使用該功能')).toBeVisible();
    }
  });

  test('unknown routes fall back to the landing page', async ({ page }) => {
    await page.goto('/this-route-does-not-exist');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: '交大課程助理', level: 3 })).toBeVisible();
  });

  // social-auth-app-django >= 6 only accepts POST on the begin endpoint, so the button submits a form.
  // The dev-settings API has no CSRF middleware (no real csrftoken cookie), so plant one to check
  // that the form carries it as csrfmiddlewaretoken.
  test('Google login button sends a POST to the OAuth begin endpoint', async ({ page, context }) => {
    await context.addCookies([{ name: 'csrftoken', value: 'e2e-token', url: 'http://127.0.0.1' }]);
    const methods = await captureGoogleBegin(page);
    await page.goto('/');
    await page.getByRole('button', { name: /使用Google登入/ }).click();
    await expect.poll(() => methods.length).toBeGreaterThan(0);
    expect(methods).toEqual(['POST']);
    expect(methods.bodies[0]).toContain('csrfmiddlewaretoken=e2e-token');
  });
});
