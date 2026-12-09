import { test, expect, SEM } from './fixtures';
import { openSimulation, searchCourse, rowButtons } from './support/simulation';
import { timetableCell } from './support/timetable';
import { WEEKDAY_COURSE, WEEKEND_COURSE } from './support/courses';
import { category, courseCard, openSimulatorFresh } from './support/simulator';
import { centerOf, touchDrag } from './support/touch';

// Project "mobile" (Pixel 7, 412px wide): the mobile layouts of /simulation and /simulator.
const nav = (page: import('@playwright/test').Page, label: string) =>
  page.getByRole('button', { name: label, exact: true });

test.describe('simulation (mobile)', () => {
  test('bottom navigation: search, add, timetable, collection, settings drawer', async ({ page, api }) => {
    await openSimulation(page);
    // with ?sem= the app opens on the timetable tab
    await expect(page.getByText(`歷年課程：${SEM}`)).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();

    await nav(page, '搜尋').click();
    const row = await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);
    await rowButtons(row).first().click();
    await expect.poll(async () => (await (await api.get(`/api/simulation/user/?sem=${SEM}`)).json()).courses.length).toBe(1);

    await nav(page, '課表').click();
    await expect(await timetableCell(page, WEEKDAY_COURSE.day, WEEKDAY_COURSE.periods[0])).toContainText(WEEKDAY_COURSE.name);
    await expect(page.getByText(`總計: ${WEEKDAY_COURSE.credit}學分/${WEEKDAY_COURSE.slots}小時`)).toBeVisible();

    await nav(page, '收藏').click();
    const item = page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name });
    await rowButtons(item).nth(0).click(); // hide
    await nav(page, '課表').click();
    await expect(page.getByRole('table')).not.toContainText(WEEKDAY_COURSE.name);

    // settings: bottom-nav button opens the drawer
    await nav(page, '設定').click();
    const weekend = page.getByRole('listitem').filter({ hasText: '顯示周末' }).getByRole('checkbox');
    await expect(weekend).toBeChecked();
    await weekend.uncheck();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('table').getByRole('cell', { name: 'S', exact: true })).toHaveCount(0);

    // reload keeps the collected (hidden) course and the setting
    await openSimulation(page);
    await expect(page.getByRole('table')).not.toContainText(WEEKDAY_COURSE.name);
    await nav(page, '收藏').click();
    await expect(page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name })).toBeVisible();
  });

  test('swiping in from the right edge opens the settings drawer (SwipeableDrawer)', async ({ page }) => {
    await openSimulation(page);
    await expect(page.getByRole('table')).toBeVisible();
    const vp = page.viewportSize()!;
    await expect(page.getByText('隱藏大一體育')).toBeHidden();
    await touchDrag(page, { x: vp.width - 4, y: vp.height / 2 }, { x: vp.width - 260, y: vp.height / 2 });
    await expect(page.getByText('隱藏大一體育')).toBeVisible();
    // tapping the backdrop closes it again
    await page.mouse.click(20, vp.height / 2);
    await expect(page.getByText('隱藏大一體育')).toBeHidden();
  });

  test('weekend course is reachable from the free-time menu on a touch device', async ({ page }) => {
    await openSimulation(page);
    await (await timetableCell(page, WEEKEND_COURSE.day, WEEKEND_COURSE.periods[0])).tap();
    await page.getByRole('menuitem', { name: '找所有課' }).tap();
    // switches to the search tab and lists the weekend course
    await expect(page.getByRole('listitem').filter({ hasText: WEEKEND_COURSE.name })).toBeVisible();
  });
});

test.describe('credit simulator (mobile)', () => {
  test('tabs, move a course via the menu, save, reload', async ({ page }) => {
    await openSimulatorFresh(page);
    // mobile view: bottom navigation 操作 / 統計 / 類別 / 設定
    for (const label of ['操作', '統計', '類別', '設定']) await expect(nav(page, label)).toBeVisible();
    await nav(page, '統計').click();
    await expect(page.getByText('必修', { exact: true }).first()).toBeVisible();
    await nav(page, '類別').click();
    await expect(page.getByText('通識 ─ 核心人文', { exact: true }).first()).toBeVisible();
    await nav(page, '操作').click();

    // move 大一英文 from 外語 to 選修 with the card menu
    await courseCard(category(page, '外語'), '大一英文').locator('svg').last().click();
    await page.getByRole('menuitem', { name: '移至...' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('[aria-haspopup="listbox"]').click();
    await page.getByRole('option', { name: '選修', exact: true }).click();
    await dialog.getByRole('button', { name: '確認' }).click();
    await expect(courseCard(category(page, '選修'), '大一英文')).toBeVisible();

    // the unsaved-changes snackbar offers 儲存
    await expect(page.getByText('有未儲存的變更')).toBeVisible();
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page.getByText('有未儲存的變更')).toBeHidden();

    await page.reload();
    await expect(courseCard(category(page, '選修'), '大一英文')).toBeVisible();
  });

  test('long-press drag with touch moves a course between categories', async ({ page }) => {
    await openSimulatorFresh(page);
    // both cards are on screen without scrolling (必修 is above 選修 in the single mobile column)
    const card = courseCard(category(page, '必修'), '微積分(抵免)');
    const target = courseCard(category(page, '選修'), '實務專題(三)');
    const from = await centerOf(card);
    const to = await centerOf(target);
    await touchDrag(page, from, to, { holdMs: 400, steps: 30 });
    await expect(courseCard(category(page, '選修'), '微積分(抵免)')).toBeVisible();
    await expect(courseCard(category(page, '必修'), '微積分(抵免)')).toHaveCount(0);
    await expect(page.getByText('有未儲存的變更')).toBeVisible();
  });
});
