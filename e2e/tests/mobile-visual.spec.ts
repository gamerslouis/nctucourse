import { test, expect } from './fixtures';
import { openSimulatorFresh } from './support/simulator';
import { copyrightMask, settleForScreenshot } from './support/screenshot';

// Project "mobile" (Pixel 7). Baselines: tests/__screenshots__/mobile-visual.spec.ts/
test('credit simulator (mobile)', async ({ page }) => {
  await openSimulatorFresh(page);
  // dismiss the persistent info snackbar (its close button is the only icon button in it)
  await page.getByText('成功匯入新資料！').locator('xpath=ancestor::*[contains(@class,"notistack-MuiContent")][1]').getByRole('button').click();
  await expect(page.getByText('成功匯入新資料！')).toBeHidden();
  await settleForScreenshot(page);
  await expect(page).toHaveScreenshot('simulator-mobile.png', {
    mask: [copyrightMask(page)],
  });
});
