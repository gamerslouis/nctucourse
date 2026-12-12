import { test, expect, SEM } from './fixtures';
import { openSimulation, searchCourse, rowButtons, searchBox } from './support/simulation';
import { timetableCell } from './support/timetable';
import {
  COMMON_COURSE, THURSDAY_NON_COMMON_COURSE, WEEKDAY_COURSE, WEEKEND_COURSE,
} from './support/courses';

const userCourses = async (api: import('@playwright/test').APIRequestContext) =>
  ((await (await api.get(`/api/simulation/user/?sem=${SEM}`)).json()).courses as { course_id: string; visible: boolean }[]);

test.describe('simulation (desktop)', () => {
  test('course DB loads, search, add to timetable, hide/show, remove, persistence across reload', async ({ page, api }) => {
    await openSimulation(page);
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();

    // --- search a real 1151 course by its code and add it
    const result = await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);
    await expect(result).toHaveCount(1);
    await expect(result).toContainText(WEEKDAY_COURSE.teacher);
    await expect(result).toContainText(`${WEEKDAY_COURSE.code}|${WEEKDAY_COURSE.display}|`);
    await rowButtons(result).first().click();

    // --- appears in the timetable on Tuesday (二), periods B, C, D - and nowhere else
    for (const period of WEEKDAY_COURSE.periods) {
      await expect(await timetableCell(page, WEEKDAY_COURSE.day, period)).toContainText(WEEKDAY_COURSE.name);
    }
    await expect(await timetableCell(page, 'T', '1')).not.toContainText(WEEKDAY_COURSE.name);
    await expect(await timetableCell(page, 'W', '2')).not.toContainText(WEEKDAY_COURSE.name);
    await expect(page.getByText('總計: 3學分/3小時')).toBeVisible();
    // the search row now offers "remove" instead of "add"; server has the course, visible
    await expect.poll(() => userCourses(api)).toEqual([{ course_id: WEEKDAY_COURSE.id, visible: true }]);

    // --- collection tab: toggle visibility
    await page.getByRole('tab', { name: '收藏' }).click();
    const item = page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name });
    await expect(item).toBeVisible();
    await rowButtons(item).nth(0).click(); // visibility toggle (hide)
    await expect(await timetableCell(page, 'T', '2')).not.toContainText(WEEKDAY_COURSE.name);
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();
    await expect(item).toBeVisible(); // still collected
    await expect.poll(() => userCourses(api)).toEqual([{ course_id: WEEKDAY_COURSE.id, visible: false }]);

    // --- reload: collected-but-hidden state is restored from the backend
    await openSimulation(page);
    await page.getByRole('tab', { name: '收藏' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name })).toBeVisible();
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();
    await expect(await timetableCell(page, 'T', '3')).not.toContainText(WEEKDAY_COURSE.name);

    // show again, reload: visible in timetable
    await rowButtons(page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name })).nth(0).click();
    await expect(await timetableCell(page, 'T', '3')).toContainText(WEEKDAY_COURSE.name);
    await openSimulation(page);
    await expect(await timetableCell(page, 'T', '3')).toContainText(WEEKDAY_COURSE.name);
    await expect(page.getByText('總計: 3學分/3小時')).toBeVisible();

    // --- remove from collection
    await page.getByRole('tab', { name: '收藏' }).click();
    await rowButtons(page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name })).nth(1).click(); // delete
    await expect(page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name })).toHaveCount(0);
    await expect(await timetableCell(page, 'T', '3')).not.toContainText(WEEKDAY_COURSE.name);
    await expect.poll(() => userCourses(api)).toEqual([]);
    await openSimulation(page);
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();
  });

  test('search by name and teacher; weekend/extended-timetable settings persist', async ({ page }) => {
    await openSimulation(page);
    const byName = await searchCourse(page, WEEKEND_COURSE.name, WEEKEND_COURSE.name);
    await expect(byName.first()).toContainText(WEEKEND_COURSE.code);

    await searchBox(page).fill(WEEKDAY_COURSE.teacher);
    await searchBox(page).press('Enter');
    await expect(page.getByRole('listitem').filter({ hasText: WEEKDAY_COURSE.name })).toBeVisible();

    // add the Saturday course: weekend columns (S, U) are shown by default
    await searchBox(page).fill(WEEKEND_COURSE.code);
    await searchBox(page).press('Enter');
    await rowButtons(page.getByRole('listitem').filter({ hasText: WEEKEND_COURSE.name })).first().click();
    await expect(page.getByText(`總計: ${WEEKEND_COURSE.credit}學分/${WEEKEND_COURSE.slots}小時`)).toBeVisible();
    const table = page.getByRole('table');
    for (const period of WEEKEND_COURSE.periods) {
      await expect(await timetableCell(page, WEEKEND_COURSE.day, period)).toContainText(WEEKEND_COURSE.name);
    }
    await expect(table.getByRole('cell', { name: 'U', exact: true })).toBeVisible();
    // extended timetable is on by default: first (y) and last (d) period rows exist
    await expect(table.getByRole('cell', { name: 'y', exact: true })).toBeVisible();
    await expect(table.getByRole('cell', { name: 'd', exact: true })).toBeVisible();

    // settings drawer (the FAB)
    await page.getByRole('button', { name: '設定', exact: true }).click();
    const setting = (label: string) => page.getByRole('listitem').filter({ hasText: label }).getByRole('checkbox');
    await setting('顯示周末').uncheck();
    await setting('擴展課表').uncheck();
    await page.keyboard.press('Escape');
    await expect(table.getByRole('cell', { name: 'S', exact: true })).toHaveCount(0);
    await expect(table.getByRole('cell', { name: 'y', exact: true })).toHaveCount(0);
    await expect(table.getByRole('cell', { name: 'z', exact: true })).toBeVisible();
    await expect(table).not.toContainText(WEEKEND_COURSE.name);

    // settings are kept in localStorage: still applied after a reload
    await openSimulation(page);
    await expect(table.getByRole('cell', { name: 'S', exact: true })).toHaveCount(0);
    await expect(table.getByRole('cell', { name: 'y', exact: true })).toHaveCount(0);
    // old time-code setting switches headers to digits/letters
    await page.getByRole('button', { name: '設定', exact: true }).click();
    await setting('使用新版代碼').uncheck();
    await page.keyboard.press('Escape');
    await expect(table.getByRole('cell', { name: '一', exact: true })).toBeVisible();
  });

  test('settings "clear all courses" asks for confirmation and empties timetable and collection', async ({ page, api }) => {
    await api.post('/api/simulation/user/', { data: { course_id: WEEKDAY_COURSE.id, visible: true } });
    await openSimulation(page);
    await expect(await timetableCell(page, WEEKDAY_COURSE.day, WEEKDAY_COURSE.periods[0])).toContainText(WEEKDAY_COURSE.name);

    const clickClear = async () => {
      if (!(await page.getByText('清除所有課程').isVisible())) await page.getByRole('button', { name: '設定', exact: true }).click();
      await page.getByText('清除所有課程').click();
    };
    // dismissing the confirm dialog must not delete anything
    page.once('dialog', (d) => d.dismiss());
    await clickClear();
    await expect.poll(() => userCourses(api)).toHaveLength(1);

    const cleared = page.waitForResponse((r) => r.url().includes('/api/simulation/user/clear/') && r.ok());
    page.once('dialog', (d) => d.accept());
    await clickClear();
    expect((await cleared).request().method()).toBe('POST');
    await expect.poll(() => userCourses(api)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();
    await expect(await timetableCell(page, WEEKDAY_COURSE.day, WEEKDAY_COURSE.periods[0])).not.toContainText(WEEKDAY_COURSE.name);
  });

  test('free-time search: general courses only vs all courses for an empty slot', async ({ page }) => {
    await openSimulation(page);
    const list = page.getByRole('listitem').filter({ hasText: /\d{3,}\|/ });
    const slotOf = (c: typeof COMMON_COURSE) => timetableCell(page, c.day, c.periods[0]);

    // Thursday (R) period a: "找通識" lists general-education courses only
    await (await slotOf(COMMON_COURSE)).click();
    await page.getByRole('menuitem', { name: '找通識' }).click();
    await expect(list.filter({ hasText: COMMON_COURSE.name })).toBeVisible();
    await expect(list.filter({ hasText: THURSDAY_NON_COMMON_COURSE.name })).toHaveCount(0);
    const commonCount = await list.count();
    for (const t of await list.allInnerTexts()) expect(t.replace(/[\s·]/g, '')).toMatch(/\|(?:[^|]*,)?R[^-,|]*a/); // every result meets on Thursday, period a

    // same slot, "找所有課" also lists the non-general course
    await (await slotOf(COMMON_COURSE)).click();
    await page.getByRole('menuitem', { name: '找所有課' }).click();
    await expect(list.filter({ hasText: THURSDAY_NON_COMMON_COURSE.name })).toBeVisible();
    await expect(list.filter({ hasText: COMMON_COURSE.name })).toBeVisible();
    expect(await list.count()).toBeGreaterThan(commonCount);

    // narrow the (long) free-slot result list down to one row, then collect it from there
    await searchBox(page).fill(THURSDAY_NON_COMMON_COURSE.code);
    await searchBox(page).press('Enter');
    await expect(list).toHaveCount(1);
    await rowButtons(list).first().click();
    await expect(await slotOf(THURSDAY_NON_COMMON_COURSE)).toContainText(THURSDAY_NON_COMMON_COURSE.name);
  });

  test('category search narrows courses by 學院/系所', async ({ page }) => {
    await openSimulation(page);
    await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name); // wait for DB readiness
    await page.getByRole('checkbox', { name: '分類搜尋' }).check();
    const selects = page.getByRole('combobox');
    await expect(selects.first()).toBeVisible();
    await selects.first().selectOption('通識');
    // next level appears after choosing a branch; walk down until the 搜尋 button becomes enabled
    const go = page.getByRole('button', { name: '搜尋', exact: true });
    for (let i = 1; i < 4 && !(await go.isEnabled()); i++) {
      const sel = selects.nth(i);
      await expect(sel).toBeVisible();
      const values = await sel.locator('option:not([disabled])').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
      await sel.selectOption(values.filter((v) => v)[0]);
    }
    await expect(go).toBeEnabled();
    await go.click();
    await expect(page.getByRole('listitem').filter({ hasText: /\d{3,}\|/ }).first()).toBeVisible();
  });
});

test.describe('deep links and reload', () => {
  test('/simulation?sem=1151 deep link works and survives reload', async ({ page, api }) => {
    await api.post('/api/simulation/user/', { data: { course_id: WEEKDAY_COURSE.id, visible: true } });
    await page.goto(`/simulation?sem=${SEM}`);
    await expect(page.getByText(`歷年課程：${SEM}`)).toBeVisible();
    await expect(await timetableCell(page, 'T', '2')).toContainText(WEEKDAY_COURSE.name);
    await page.reload();
    await expect(page).toHaveURL(new RegExp(`/simulation\\?sem=${SEM}$`));
    await expect(await timetableCell(page, 'T', '2')).toContainText(WEEKDAY_COURSE.name);
  });
});
