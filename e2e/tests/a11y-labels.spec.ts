import { test, expect, SEM } from './fixtures';
import { openSimulation } from './support/simulation';
import { WEEKDAY_COURSE } from './support/courses';

test.describe('accessible names', () => {
  test('simulation: the settings FAB is named 設定', async ({ page }) => {
    await openSimulation(page);
    await expect(page.getByRole('button', { name: '設定', exact: true })).toBeVisible();
  });

  test('export form: checkboxes and the size fields are associated with their labels', async ({ page, api }) => {
    const res = await api.post('/api/simulation/user/', { data: { course_id: WEEKDAY_COURSE.id, visible: true } });
    expect(res.status()).toBe(201);
    await page.goto(`/simulation/export?sem=${SEM}`);
    await expect(page.getByRole('table')).toContainText(WEEKDAY_COURSE.name);

    for (const name of ['顯示授課教師:', '顯示教室:', '顯示格線:', '扁平化:', '顯示舊版時間代碼:', '顯示課程類別設定', '顯示主題配置:']) {
      await expect(page.getByRole('checkbox', { name })).toBeVisible();
    }
    // the weekend / extended-period checkboxes keep their own label
    await expect(page.getByRole('checkbox', { name: '六', exact: true })).toBeVisible();
    for (const name of ['寬', '高', '瀏海高度']) {
      await expect(page.getByRole('textbox', { name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('textbox', { name: '字體大小:' })).toBeVisible();
  });
});
