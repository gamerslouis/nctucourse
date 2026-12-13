import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect, SEM } from './fixtures';
import { openSimulation, rowButtons } from './support/simulation';
import { timetableCell } from './support/timetable';

type Custom = { id: number; name: string; time: string; room: string; credit: number; visible: boolean; color: string };
const customCourses = async (api: APIRequestContext) =>
  ((await (await api.get(`/api/simulation/custom/?sem=${SEM}`)).json()).courses as Custom[]);

const NAME = '清大 演算法';

const fillDialog = async (page: Page, values: { name?: string; time?: string; room?: string; credit?: string }) => {
  const dialog = page.getByRole('dialog');
  if (values.name !== undefined) await dialog.getByLabel('名稱').fill(values.name);
  if (values.time !== undefined) await dialog.getByLabel('時間').fill(values.time);
  if (values.room !== undefined) await dialog.getByLabel('地點').fill(values.room);
  if (values.credit !== undefined) await dialog.getByLabel('學分').fill(values.credit);
};

test.describe('custom courses (desktop)', () => {
  test('add, show in collection and timetable, edit, hide, reload, delete', async ({ page, api }) => {
    await openSimulation(page);
    await page.getByRole('tab', { name: '收藏' }).click();

    // --- add (the confirm button stays disabled until the form is valid)
    await page.getByRole('button', { name: '新增自訂課程' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: '確定' })).toBeDisabled();
    await fillDialog(page, { name: NAME, time: 'W9', room: 'a-b' });
    await expect(dialog.getByRole('button', { name: '確定' })).toBeDisabled(); // '-' is a separator
    await fillDialog(page, { time: 'W1256,R8', room: '資電館', credit: '2' });
    await dialog.getByRole('button', { name: '顏色 #ff7675' }).click();
    await dialog.getByRole('button', { name: '確定' }).click();
    await expect(dialog).toHaveCount(0);

    // --- listed in the collection, drawn in the timetable, counted in the totals
    const item = page.getByRole('listitem').filter({ hasText: NAME });
    await expect(item).toBeVisible();
    await expect(item).not.toContainText('|' + NAME); // no course code for a custom course
    for (const period of ['1', '2', '5', '6']) {
      await expect(await timetableCell(page, 'W', period)).toContainText(NAME);
    }
    await expect(await timetableCell(page, 'R', '8')).toContainText(NAME);
    await expect(await timetableCell(page, 'T', '1')).not.toContainText(NAME);
    await expect(page.getByText('總計: 2學分/5小時')).toBeVisible();
    const [saved] = await customCourses(api);
    expect(saved).toMatchObject({ name: NAME, time: '3ABEF,4H', room: '資電館', credit: 2, visible: true, color: '#ff7675' });

    // --- it is not offered by the search tab
    await page.getByRole('tab', { name: '搜尋' }).click();
    await page.getByPlaceholder('課名/課號/老師').fill('演算法');
    await page.getByPlaceholder('課名/課號/老師').press('Enter');
    await expect(page.getByRole('listitem').filter({ hasText: NAME })).toHaveCount(0);
    await page.getByRole('tab', { name: '收藏' }).click();

    // --- edit: prefilled, rename and move to another slot
    await rowButtons(item).nth(1).click();
    await expect(dialog.getByLabel('名稱')).toHaveValue(NAME);
    await expect(dialog.getByLabel('時間')).toHaveValue('W1256,R8');
    await fillDialog(page, { name: '清大 編譯器', time: 'F34' });
    await dialog.getByRole('button', { name: '確定' }).click();
    await expect(dialog).toHaveCount(0);
    const renamed = page.getByRole('listitem').filter({ hasText: '清大 編譯器' });
    await expect(renamed).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: NAME })).toHaveCount(0);
    await expect(await timetableCell(page, 'W', '1')).not.toContainText('清大');
    await expect(await timetableCell(page, 'F', '3')).toContainText('清大 編譯器');
    await expect(page.getByText('總計: 2學分/2小時')).toBeVisible();

    // --- hide / reload keeps it hidden but collected / show again
    await rowButtons(renamed).nth(0).click();
    await expect(await timetableCell(page, 'F', '3')).not.toContainText('清大');
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();
    await expect.poll(async () => (await customCourses(api))[0]?.visible).toBe(false);
    await openSimulation(page);
    await page.getByRole('tab', { name: '收藏' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: '清大 編譯器' })).toBeVisible();
    await expect(await timetableCell(page, 'F', '3')).not.toContainText('清大');
    await rowButtons(page.getByRole('listitem').filter({ hasText: '清大 編譯器' })).nth(0).click();
    await expect(await timetableCell(page, 'F', '3')).toContainText('清大 編譯器');
    await expect(page.getByText('總計: 2學分/2小時')).toBeVisible();

    // --- the timetable's own menu hides / removes it too (and has no course-info link)
    await (await timetableCell(page, 'F', '3')).getByText('清大 編譯器').click();
    await expect(page.getByRole('menuitem', { name: '詳細資訊' })).toHaveCount(0);
    await page.getByRole('menuitem', { name: '隱藏' }).click();
    await expect(await timetableCell(page, 'F', '3')).not.toContainText('清大');
    await rowButtons(page.getByRole('listitem').filter({ hasText: '清大 編譯器' })).nth(0).click();

    // --- delete
    await rowButtons(page.getByRole('listitem').filter({ hasText: '清大 編譯器' })).nth(2).click();
    await expect(page.getByRole('listitem').filter({ hasText: '清大 編譯器' })).toHaveCount(0);
    await expect(await timetableCell(page, 'F', '3')).not.toContainText('清大');
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();
    await expect.poll(() => customCourses(api)).toEqual([]);
    await openSimulation(page);
    await page.getByRole('tab', { name: '收藏' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: '清大' })).toHaveCount(0);
  });

  test('the export page draws custom courses; "clear all" removes them', async ({ page, api }) => {
    const created = await api.post(`/api/simulation/custom/?sem=${SEM}`, {
      data: { name: NAME, time: '3AB', room: '資電館', credit: 1, color: '#ff7675' },
    });
    expect(created.status()).toBe(201);

    await page.goto(`/simulation/export?sem=${SEM}`);
    await expect(page.getByRole('table')).toContainText(NAME);

    await openSimulation(page);
    await expect(await timetableCell(page, 'W', '1')).toContainText(NAME);
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '設定', exact: true }).click();
    await page.getByRole('button', { name: '清除所有課程' }).click();
    await expect(page.getByText('總計: 0學分/0小時')).toBeVisible();
    await expect.poll(() => customCourses(api)).toEqual([]);
  });
});
