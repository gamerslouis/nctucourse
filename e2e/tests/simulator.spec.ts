import { test, expect } from './fixtures';
import { category, courseCard, dragTo, openSimulatorFresh } from './support/simulator';

test.describe('credit simulator (desktop)', () => {
  test('first visit: disclaimer, import from transcript, categories are filled by course type/dimension', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', (r) => {
      const m = /\/api\/accounts\/(sim_\w+)/.exec(r.url());
      if (m && r.method() !== 'OPTIONS') calls.push(m[1]);
    });
    await openSimulatorFresh(page);

    // template 107 was chosen because the transcript contains a 通識 course
    for (const name of ['必修', '選修', '通識 ─ 核心人文', '外語', '體育', '服務學習', '藝文賞析']) {
      await expect(category(page, name)).toBeVisible();
    }
    await expect(courseCard(category(page, '必修'), '計算機概論')).toBeVisible();
    await expect(courseCard(category(page, '必修'), '微積分(抵免)')).toBeVisible(); // transfer credit
    await expect(courseCard(category(page, '選修'), '網路概論')).toBeVisible(); // pending (未送註冊組) is still shown
    await expect(courseCard(category(page, '通識 ─ 核心人文'), '人文與藝術')).toBeVisible();
    await expect(courseCard(category(page, '外語'), '大一英文')).toBeVisible();
    await expect(courseCard(category(page, '體育'), '體育(桌球)')).toBeVisible();
    await expect(courseCard(category(page, '服務學習'), '服務學習(一)')).toBeVisible();
    // withdrawn (W) courses are not imported at all
    await expect(page.getByText('作業系統', { exact: true })).toHaveCount(0);
    // credits are rendered on the card
    await expect(courseCard(category(page, '必修'), '實務專題(一)')).toContainText('12學分');

    // unclassified course lives in the collapsible "未分類課程" tray
    await page.getByText('未分類課程').click();
    await expect(courseCard(page, '社團活動')).toBeVisible();

    // the whole first-visit protocol was exercised
    await expect.poll(() => calls).toEqual(expect.arrayContaining(['sim_data', 'sim_confirm', 'sim_imported', 'sim_update']));
    // after the automatic save there is nothing unsaved
    await expect(page.getByText('有未儲存的變更')).toBeHidden();
  });

  test('drag a course to another category, save, reload: the move is persisted', async ({ page }) => {
    await openSimulatorFresh(page);
    await page.getByText('成功匯入新資料！').first().waitFor();
    const from = category(page, '外語');
    const to = category(page, '選修');
    await expect(courseCard(from, '大一英文')).toBeVisible();

    await dragTo(page, courseCard(from, '大一英文'), courseCard(to, '網路概論'));

    await expect(courseCard(to, '大一英文')).toBeVisible();
    await expect(courseCard(from, '大一英文')).toHaveCount(0);
    await expect(page.getByText('有未儲存的變更')).toBeVisible();

    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page.getByText('有未儲存的變更')).toBeHidden();

    await page.reload();
    await expect(courseCard(category(page, '選修'), '大一英文')).toBeVisible();
    await expect(courseCard(category(page, '外語'), '大一英文')).toHaveCount(0);
    await expect(page.getByText('交大課程助理學分模擬器 免責聲明')).toHaveCount(0);
  });

  test('reordering inside a category by drag, and moving a course to 未分類 via the menu', async ({ page }) => {
    await openSimulatorFresh(page);
    const required = category(page, '必修');
    // course names in on-screen order (the card is the focusable ancestor of its credit label)
    const names = () =>
      required.getByText(/^\d+學分$/).evaluateAll((els) =>
        els.map((el) => (el.closest('[tabindex="0"]') as HTMLElement).innerText.split('\n')[0]));
    const before = await names();
    expect(before.length).toBeGreaterThan(3);

    // drag the last card in front of the first one
    const last = courseCard(required, before[before.length - 1]);
    const first = courseCard(required, before[0]);
    await dragTo(page, last, first, { x: 40, y: 2 });
    await expect.poll(names).toEqual([before[before.length - 1], ...before.slice(0, -1)]);

    // "移至..." via the card's three-dot icon (an svg without accessible name)
    await courseCard(required, '計算機概論').locator('svg').last().click();
    await page.getByRole('menuitem', { name: '移至...' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('[aria-haspopup="listbox"]').click();
    await page.getByRole('option', { name: '未分類課程' }).click();
    await dialog.getByRole('button', { name: '確認' }).click();
    await expect(courseCard(required, '計算機概論')).toHaveCount(0);
    await page.getByText('未分類課程').click();
    await expect(courseCard(page, '計算機概論')).toBeVisible();
  });

  test('template export/import round trip', async ({ page }) => {
    await openSimulatorFresh(page);
    await page.locator('.MuiFab-root').click(); // options FAB (no accessible name)
    await page.getByRole('button', { name: '匯入/匯出模板' }).click();
    const dialog = page.getByRole('dialog');
    const exported = JSON.parse(await dialog.getByRole('textbox').first().inputValue());
    expect(exported.version).toBe(2);
    expect(exported.categories).toEqual(expect.arrayContaining(['必修', '選修', '外語', '體育', '服務學習', '藝文賞析']));
    expect(exported.targets['體育']).toEqual([null, 6]);

    // invalid template keeps the apply button disabled
    const importBox = dialog.getByRole('textbox').nth(1);
    await importBox.fill('{"nope":1}');
    await expect(dialog.getByRole('button', { name: '套用' })).toBeDisabled();

    // add a custom category to the template and apply it
    exported.categories.push('我的自訂類別');
    exported.targets['我的自訂類別'] = [3, null];
    await importBox.fill(JSON.stringify(exported));
    await expect(dialog.getByRole('button', { name: '套用' })).toBeEnabled();
    await dialog.getByRole('button', { name: '套用' }).click();

    await expect(category(page, '我的自訂類別')).toBeVisible();
    // data is re-imported with the new template: courses still land in matching categories
    await expect(courseCard(category(page, '必修'), '計算機概論')).toBeVisible();
    // and the exported template now contains the custom category (round trip)
    await page.locator('.MuiFab-root').click();
    await page.getByRole('button', { name: '匯入/匯出模板' }).click();
    const again = JSON.parse(await page.getByRole('dialog').getByRole('textbox').first().inputValue());
    expect(again.categories).toContain('我的自訂類別');
    expect(again.targets['我的自訂類別']).toEqual([3, null]);
  });
});
