import { test, expect } from './fixtures';
import { openSimulatorFresh } from './support/simulator';

// Project "mobile" (Pixel 7). Baselines: tests/__screenshots__/mobile-visual.spec.ts/
test('credit simulator (mobile)', async ({ page }) => {
  await openSimulatorFresh(page);
  // dismiss the persistent info snackbar (its close button is the only icon button in it)
  await page.getByText('成功匯入新資料！').locator('xpath=ancestor::*[contains(@class,"SnackbarItem")][1]').getByRole('button').click();
  await expect(page.getByText('成功匯入新資料！')).toBeHidden();
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot('simulator-mobile.png', {
    mask: [page.getByText(/Copyright ©/).locator('..')],
  });
});
