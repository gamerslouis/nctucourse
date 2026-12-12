import fs from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect, SEM } from './fixtures';
import { WEEKDAY_COURSE, WEEKEND_COURSE, WEEKEND_ROOM_COURSE } from './support/courses';

async function collect(api: APIRequestContext, ...ids: string[]) {
  for (const id of ids) {
    const res = await api.post('/api/simulation/user/', { data: { course_id: id, visible: true } });
    expect(res.status()).toBe(201);
  }
}

/** The settings form renders "<title> <checkbox>" rows without label association. */
const formCheckbox = (page: Page, title: string) =>
  page.getByText(title, { exact: true }).locator('..').getByRole('checkbox');

/** Opens the export page and waits until the collected courses are rendered in the preview table. */
export async function openExport(page: Page, expectCourseName: string) {
  await page.goto(`/simulation/export?sem=${SEM}`);
  await expect(page.getByRole('table')).toContainText(expectCourseName);
}

test.describe('timetable export page (/simulation/export)', () => {
  test.beforeEach(async ({ api }) => {
    await collect(api, WEEKDAY_COURSE.id, WEEKEND_COURSE.id, WEEKEND_ROOM_COURSE.id);
  });

  test('renders the collected courses; weekend courses appear once the weekend columns are enabled', async ({ page }) => {
    await openExport(page, WEEKDAY_COURSE.name);
    const table = page.getByRole('table');
    // header: 節數 + weekdays (new time code by default)
    await expect(table.getByRole('row').first().getByRole('cell')).toHaveText(['節數', 'M', 'T', 'W', 'R', 'F']);
    // Tuesday course sits in column T. Its consecutive periods 2-4 are merged into one block that
    // is rendered in the first period's cell (the rows for periods 2-4 were auto-added).
    const cellAt = (period: string, col: number) =>
      table.getByRole('row').filter({ has: page.getByRole('cell', { name: period, exact: true }) })
        .getByRole('cell').nth(col);
    const tuesdayCol = 2;
    await expect(cellAt(WEEKDAY_COURSE.periods[0], tuesdayCol)).toContainText(WEEKDAY_COURSE.name);
    for (const period of WEEKDAY_COURSE.periods.slice(1)) {
      await expect(cellAt(period, tuesdayCol)).toBeEmpty();
    }
    // (recent bugfix cf3d56a) weekend courses are not shown until 六 is ticked ...
    await expect(table).not.toContainText(WEEKEND_COURSE.name);
    await page.getByRole('checkbox', { name: '六', exact: true }).check();
    await expect(table.getByRole('row').first().getByRole('cell')).toHaveText(['節數', 'M', 'T', 'W', 'R', 'F', 'S']);
    // ... and then they render in the Saturday column
    const saturdayCol = 6;
    await expect(cellAt(WEEKEND_COURSE.periods[0], saturdayCol)).toContainText(WEEKEND_COURSE.name);
    // the weekend course that has a room shows its (translated) room name: A402[GF] -> 綜合一館402[GF]
    await expect(table).toContainText(WEEKEND_ROOM_COURSE.name);
    await expect(table).toContainText('綜合一館402[GF]');
    await page.getByRole('checkbox', { name: '日', exact: true }).check();
    await expect(table.getByRole('row').first().getByRole('cell')).toHaveText(['節數', 'M', 'T', 'W', 'R', 'F', 'S', 'U']);
  });

  test('appearance settings change the preview', async ({ page }) => {
    await openExport(page, WEEKDAY_COURSE.name);
    const table = page.getByRole('table');
    const preview = page.locator('#table'); // export root element (html2canvas target)

    // teacher / room visibility
    await expect(table).not.toContainText(WEEKDAY_COURSE.teacher);
    await formCheckbox(page, '顯示授課教師:').check();
    await expect(table).toContainText(WEEKDAY_COURSE.teacher);
    await expect(table).toContainText('管理館'); // room shown by default (code M -> 管理館)
    await formCheckbox(page, '顯示教室:').uncheck();
    await expect(table).not.toContainText('管理館');
    await formCheckbox(page, '僅顯示教室代碼:').check();
    await formCheckbox(page, '顯示教室:').check();
    await expect(table).toContainText('M');

    // legacy time codes: headers 1-5 instead of M-F
    await formCheckbox(page, '顯示舊版時間代碼:').check();
    await expect(table.getByRole('row').first().getByRole('cell')).toHaveText(['節數', '1', '2', '3', '4', '5']);

    // theme: switching to a dark theme changes the preview background
    await expect(preview).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await page.locator('[aria-haspopup="listbox"]').filter({ hasText: '繽紛色' }).click();
    await page.getByRole('option', { name: '深色-dark' }).click();
    await expect(preview).not.toHaveCSS('background-color', 'rgb(255, 255, 255)');

    // size inputs resize the preview
    const before = await preview.boundingBox();
    // first text input of the "尺寸:" row is the width ("寬" label is not associated with its input)
    await page.getByText('尺寸:', { exact: true }).locator('../..').getByRole('textbox').first().fill('300');
    await expect.poll(async () => (await preview.boundingBox())!.width).toBeLessThan(before!.width);
  });

  test('exports a non-empty PNG and records the theme choice', async ({ page }) => {
    await openExport(page, WEEKDAY_COURSE.name);
    const themePosted = page.waitForResponse(
      (r) => r.url().includes('/api/simulation/export/collect_theme/') && r.request().method() === 'POST',
    );
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: '匯出課表' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('課表.png');
    expect((await themePosted).status()).toBe(201);

    const bytes = fs.readFileSync(await file.path());
    expect(bytes.length).toBeGreaterThan(10_000);
    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); // PNG magic
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    expect(width).toBeGreaterThanOrEqual(800); // 414px preview rendered at 2x scale (html2canvas) at least
    expect(height).toBeGreaterThan(width); // portrait phone-wallpaper format by default
  });

  test('unsupported/absent semester falls back to the latest available one', async ({ page }) => {
    await page.goto('/simulation/export?sem=9999');
    await expect(page.getByRole('table')).toContainText(WEEKDAY_COURSE.name);
  });
});

test('export page warns when no course is collected', async ({ page }) => {
  await page.goto(`/simulation/export?sem=${SEM}`);
  await expect(page.getByText('尚未加入任何課程，請至模擬排課頁面添加課程!')).toBeVisible();
});
