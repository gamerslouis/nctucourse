import type { Locator, Page } from '@playwright/test';

interface Point { x: number; y: number }

/**
 * Single-finger touch gesture through CDP (Playwright has no swipe API).
 * `holdMs` keeps the finger down before moving - needed for long-press drag sensors.
 */
export async function touchDrag(page: Page, from: Point, to: Point, opts: { steps?: number; holdMs?: number } = {}) {
  const { steps = 12, holdMs = 0 } = opts;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    if (holdMs) {
      // a real long press: the drag library arms its touch sensor only after the finger rested
      await page.waitForTimeout(holdMs);
    }
    for (let i = 1; i <= steps; i++) {
      const p = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

export async function centerOf(locator: Locator): Promise<Point> {
  const b = (await locator.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
