import { test, expect } from './fixtures';
import { openSimulation } from './support/simulation';
import { centerOf, touchDrag } from './support/touch';

// in-repo SwipeableViews (touch only, like react-swipeable-views before it): swipe the 搜尋/收藏 panes on the desktop layout.
test.use({ hasTouch: true });

test('swiping the left panel switches between the 搜尋 and 收藏 tabs', async ({ page }) => {
  await openSimulation(page);
  const tabSearch = page.getByRole('tab', { name: '搜尋' });
  const tabCollect = page.getByRole('tab', { name: '收藏' });
  await expect(tabSearch).toHaveAttribute('aria-selected', 'true');

  // swipe inside the left panel (the tab bar spans its full width)
  const start = await centerOf(page.getByRole('tablist'));
  const y = start.y + 250;
  await touchDrag(page, { x: start.x + 120, y }, { x: start.x - 120, y });
  await expect(tabCollect).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByPlaceholder('filter')).toBeVisible();

  await touchDrag(page, { x: start.x - 120, y }, { x: start.x + 120, y });
  await expect(tabSearch).toHaveAttribute('aria-selected', 'true');
});
