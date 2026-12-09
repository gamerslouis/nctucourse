import type { Page } from '@playwright/test';

/** Park the mouse (no hover styles) and wait for fonts so screenshots are deterministic. */
export async function settleForScreenshot(page: Page) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
}

/** The footer contains the current year; mask it in screenshots. */
export const copyrightMask = (page: Page) => page.getByText(/Copyright ©/).locator('..');
