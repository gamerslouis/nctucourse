import { expect, type Locator, type Page } from '@playwright/test';
import { SEM } from '../fixtures';

/**
 * Opens /simulation?sem=1151 and waits until the course-DB lookup and the user's collection were
 * fetched. (The user collection is requested only after the course DB is in the store, whether it
 * came from the network or from the localStorage cache.)
 */
export async function openSimulation(page: Page, sem: string | null = SEM) {
  const dbLoaded = page.waitForResponse((r) => r.url().includes('/api/simulation/all/') && r.ok());
  const userLoaded = page.waitForResponse((r) => r.url().includes('/api/simulation/user/?sem=') && r.ok());
  await page.goto(sem === null ? '/simulation' : `/simulation?sem=${sem}`);
  await Promise.all([dbLoaded, userLoaded]);
}

export const searchBox = (page: Page) => page.getByPlaceholder('課名/課號/老師');

/** Search by text (name, code or teacher) and return the matching result row. */
export async function searchCourse(page: Page, text: string, rowText: string | RegExp): Promise<Locator> {
  const row = page.getByRole('listitem').filter({ hasText: rowText });
  // The store is populated right after the network responses; retry the search until it is.
  await expect(async () => {
    await searchBox(page).fill(text);
    await searchBox(page).press('Enter');
    await expect(row.first()).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  return row;
}

/** The (add|remove) toggle in a search result row / (visibility, delete) in a collection row. */
export const rowButtons = (row: Locator) => row.locator('button');
