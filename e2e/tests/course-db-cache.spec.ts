import type { Page } from '@playwright/test';
import { test, expect, SEM } from './fixtures';
import { openSimulation, searchCourse } from './support/simulation';
import { WEEKDAY_COURSE } from './support/courses';

/** Counts requests for the course database JSON (served by the static course server). */
function trackDbRequests(page: Page) {
  const urls: string[] = [];
  page.on('request', (r) => { if (/\/all\.json$/.test(r.url())) urls.push(r.url()); });
  return urls;
}

const storage = (page: Page) =>
  page.evaluate((sem) => ({
    map: window.localStorage.getItem('database_map'),
    cacheLength: (window.localStorage.getItem(`db_cache_${sem}`) ?? '').length,
  }), SEM);

test.describe('course DB caching in localStorage', () => {
  test('first load downloads all.json once; reload and re-navigation use the cache', async ({ page }) => {
    const requests = trackDbRequests(page);

    await openSimulation(page);
    await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);
    expect(requests).toHaveLength(1);
    const { map, cacheLength } = await storage(page);
    expect(JSON.parse(map!)[SEM]).toBe(requests[0]);
    expect(cacheLength).toBeGreaterThan(500_000); // the whole 1151 DB (~1.5 MB) was cached

    // reload: still served, no new request
    await openSimulation(page);
    await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);
    // another page of the app that needs the DB (export) also does not refetch
    await page.goto(`/simulation/export?sem=${SEM}`);
    await expect(page.getByRole('table')).toBeVisible();
    expect(requests).toHaveLength(1);
  });

  test('stale cache for a different URL is ignored and replaced', async ({ page, api }) => {
    const requests = trackDbRequests(page);
    const { url: currentUrl } = await (await api.get(`/api/simulation/all/?sem=${SEM}`)).json();

    await page.goto('/'); // same origin, only to be able to seed localStorage
    await page.evaluate((sem) => {
      window.localStorage.setItem('database_map', JSON.stringify({ [sem]: 'http://127.0.0.1:1/1151/stale/all.json' }));
      // a cache that would be wrong (one fake course, no real ones) if it were used
      window.localStorage.setItem(`db_cache_${sem}`, JSON.stringify({
        courses: [['1151_000001', '', '過期的快取課程', 'FAKE0001', '1.0', '1.0', '選修', '', '10', '1', '某老師', '1ABC-', '', 0, '{}']],
        category: [], category_map: {},
      }));
    }, SEM);

    await openSimulation(page);
    await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);
    expect(requests).toEqual([currentUrl]);
    await page.getByPlaceholder('課名/課號/老師').fill('過期的快取課程');
    await page.getByPlaceholder('課名/課號/老師').press('Enter');
    await expect(page.getByRole('listitem').filter({ hasText: '過期的快取課程' })).toHaveCount(0);
    expect(JSON.parse((await storage(page)).map!)[SEM]).toBe(currentUrl);
  });

  test('corrupt cache under the current URL falls back to downloading', async ({ page, api }) => {
    const requests = trackDbRequests(page);
    const { url: currentUrl } = await (await api.get(`/api/simulation/all/?sem=${SEM}`)).json();
    await page.goto('/');
    await page.evaluate(([sem, url]) => {
      window.localStorage.setItem('database_map', JSON.stringify({ [sem]: url }));
      window.localStorage.setItem(`db_cache_${sem}`, '{not json');
    }, [SEM, currentUrl]);

    await openSimulation(page);
    await searchCourse(page, WEEKDAY_COURSE.code, WEEKDAY_COURSE.name);
    expect(requests).toEqual([currentUrl]);
  });
});
