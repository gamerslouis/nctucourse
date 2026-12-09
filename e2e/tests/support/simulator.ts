import { expect, type Locator, type Page } from '@playwright/test';
import { importTranscriptViaUi } from './transcript';

/**
 * Accordion panel of a credit category in the main panel (MUI Accordion; the summary shows the
 * category name). The "學分分類" side panel also lists category names, hence the main-panel scope.
 */
export const category = (page: Page, name: string): Locator =>
  page.locator('#simulator-main-panel .MuiAccordion-root').filter({ has: page.getByText(name, { exact: true }) });

/**
 * Course card inside a container, found by course name. The card is the drag handle, i.e. the
 * closest focusable (tabindex=0) ancestor of its title (independent of the dnd library's data-attrs).
 */
export const courseCard = (scope: Locator | Page, name: string): Locator =>
  scope.getByText(name, { exact: true }).locator('xpath=ancestor::*[@tabindex="0"][1]');

/**
 * First visit flow: import the synthetic transcript, open /simulator, accept the disclaimer.
 * Ends when the categories are rendered.
 */
export async function openSimulatorFresh(page: Page) {
  await importTranscriptViaUi(page, 'simulator');
  // importTranscriptViaUi redirects to /simulator, the disclaimer is shown on first visit
  await expect(page.getByText('交大課程助理學分模擬器 免責聲明')).toBeVisible();
  await page.getByRole('checkbox', { name: /我已詳細閱讀理解以上免責聲明/ }).check();
  await page.getByRole('button', { name: '關閉' }).click();
  await expect(page.getByText('成功匯入新資料！').first()).toBeVisible();
  await expect(category(page, '必修')).toBeVisible();
}

/** Mouse drag with intermediate steps so react-beautiful-dnd's mouse sensor picks it up. */
export async function dragTo(page: Page, source: Locator, target: Locator, targetOffset?: { x: number; y: number }) {
  const s = (await source.boundingBox())!;
  const t = (await target.boundingBox())!;
  const sx = s.x + s.width / 2;
  const sy = s.y + s.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + 10, sy + 10, { steps: 5 }); // exceed the drag threshold
  const tx = t.x + (targetOffset?.x ?? t.width / 2);
  const ty = t.y + (targetOffset?.y ?? t.height / 2);
  await page.mouse.move(tx, ty, { steps: 25 });
  await page.mouse.move(tx, ty + 1, { steps: 3 }); // let the placeholder settle over the target
  await page.mouse.up();
}
