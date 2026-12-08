import { test, expect, SEM } from './fixtures';
import { openSimulation } from './support/simulation';
import { MONDAY_COURSE, WEEKDAY_COURSE, WEEKEND_ROOM_COURSE } from './support/courses';
import { openSimulatorFresh } from './support/simulator';

// Visual regression (chromium/linux baselines in tests/__screenshots__). Fixed viewport comes
// from the project (1440x900, DSF 1); CSS animations are disabled by the global expect config;
// third-party fonts are blocked so the fallback CJK font is used everywhere.
// Update with:  pnpm update-snapshots
const FONTS = () => document.fonts.ready;

test.beforeEach(async ({ api }) => {
  for (const c of [WEEKDAY_COURSE, MONDAY_COURSE, WEEKEND_ROOM_COURSE]) {
    await api.post('/api/simulation/user/', { data: { course_id: c.id, visible: true } });
  }
});

test.describe('visual regression (desktop)', () => {
  test('credit simulator', async ({ page }) => {
    await openSimulatorFresh(page);
    await page.mouse.move(0, 0);
    await page.evaluate(FONTS);
    await expect(page).toHaveScreenshot('simulator-desktop.png', {
      mask: [page.getByText(/Copyright ©/).locator('..')], // contains the current year
    });
  });
});

// The timetable (extended, 16 periods) and the export preview (818px) are taller than the default
// viewport: use a tall one so the sticky footer does not cover element screenshots.
test.describe('visual regression (tall viewport)', () => {
  test.use({ viewport: { width: 1440, height: 1300 } });

  test('timetable', async ({ page }) => {
    await openSimulation(page);
    await expect(page.getByRole('table')).toContainText(WEEKDAY_COURSE.name);
    await page.mouse.move(0, 0);
    await page.evaluate(FONTS);
    await expect(page.getByRole('table')).toHaveScreenshot('timetable.png', {
      mask: [page.locator('.MuiFab-root')], // settings FAB floats over the table's bottom-right corner
    });
  });

  test('export table', async ({ page }) => {
    await page.goto(`/simulation/export?sem=${SEM}`);
    await expect(page.getByRole('table')).toContainText(WEEKDAY_COURSE.name);
    await page.getByRole('checkbox', { name: '六', exact: true }).check();
    await expect(page.getByRole('table')).toContainText(WEEKEND_ROOM_COURSE.name);
    // wait for the (auto-hiding) warning snackbar so it cannot overlap the preview
    await expect(page.getByText('特別注意')).toBeHidden({ timeout: 20_000 });
    await page.mouse.move(0, 0);
    await page.evaluate(FONTS);
    await expect(page.locator('#table')).toHaveScreenshot('export-table.png');
  });
});
