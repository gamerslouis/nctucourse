import { test, expect } from './fixtures';
import { openSimulation, searchCourse, rowButtons } from './support/simulation';
import { timetableCell } from './support/timetable';
import { WEEKDAY_COURSE, WEEKEND_COURSE } from './support/courses';

// Hover is a desktop-only feature (disabled where matchMedia('(hover: hover)') is false), and this file
// is not matched by the mobile project, so it only runs in the desktop chromium project.

const PREVIEW = 'div[class*="preview"]';
const OUTLINE = 'rgb(40, 53, 147)'; // #283593, courseHighlight

test.describe('hover preview (desktop)', () => {
  test('hovering a search result previews its slots; moving away clears it', async ({ page }) => {
    await openSimulation(page);
    const result = await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);

    await result.hover();
    for (const period of WEEKDAY_COURSE.periods) {
      const preview = (await timetableCell(page, WEEKDAY_COURSE.day, period)).locator(PREVIEW);
      await expect(preview).toHaveCount(1);
      await expect(preview).toHaveCSS('border-top-style', 'dashed');
    }
    // exactly the course's slots and nothing else
    await expect(page.locator(`table ${PREVIEW}`)).toHaveCount(WEEKDAY_COURSE.slots);
    await expect((await timetableCell(page, 'W', WEEKDAY_COURSE.periods[0])).locator(PREVIEW)).toHaveCount(0);

    // moving onto the row's action buttons keeps the preview
    await rowButtons(result).first().hover();
    await expect(page.locator(`table ${PREVIEW}`)).toHaveCount(WEEKDAY_COURSE.slots);

    await page.getByRole('heading').first().hover();
    await expect(page.locator(`table ${PREVIEW}`)).toHaveCount(0);
  });

  test('no preview for a course already on the timetable; hovering its block outlines all its blocks', async ({ page }) => {
    await openSimulation(page);
    const result = await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);
    await rowButtons(result).first().click();
    const blocks = page.getByRole('table').getByRole('button').filter({ hasText: WEEKDAY_COURSE.name });
    await expect(blocks).toHaveCount(WEEKDAY_COURSE.slots);

    // in the list: already on the table, so no dashed preview
    await result.hover();
    await expect(page.locator(`table ${PREVIEW}`)).toHaveCount(0);
    // ... but the same-course blocks are outlined
    for (let i = 0; i < WEEKDAY_COURSE.slots; i++) await expect(blocks.nth(i)).toHaveCSS('outline-color', OUTLINE);

    // a second course; hovering one of the first course's blocks outlines only that course's blocks
    await searchCourse(page, WEEKEND_COURSE.code, WEEKEND_COURSE.name);
    await rowButtons(page.getByRole('listitem').filter({ hasText: WEEKEND_COURSE.name })).first().click();
    const other = page.getByRole('table').getByRole('button').filter({ hasText: WEEKEND_COURSE.name });
    await expect(other).toHaveCount(WEEKEND_COURSE.slots);

    await page.getByRole('heading').first().hover();
    for (let i = 0; i < WEEKDAY_COURSE.slots; i++) await expect(blocks.nth(i)).not.toHaveCSS('outline-color', OUTLINE);

    await blocks.nth(1).hover();
    for (let i = 0; i < WEEKDAY_COURSE.slots; i++) await expect(blocks.nth(i)).toHaveCSS('outline-color', OUTLINE);
    for (let i = 0; i < WEEKEND_COURSE.slots; i++) await expect(other.nth(i)).not.toHaveCSS('outline-color', OUTLINE);

    await other.first().hover();
    for (let i = 0; i < WEEKDAY_COURSE.slots; i++) await expect(blocks.nth(i)).not.toHaveCSS('outline-color', OUTLINE);
    for (let i = 0; i < WEEKEND_COURSE.slots; i++) await expect(other.nth(i)).toHaveCSS('outline-color', OUTLINE);
  });
});
