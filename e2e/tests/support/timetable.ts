import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Cell of the /simulation timetable for a weekday header text (new codes M T W R F S U) and a period label.
 * The table is the only <table> on the page; header cells are plain cells in the first row.
 */
export async function timetableCell(page: Page, day: string, period: string): Promise<Locator> {
  const table = page.getByRole('table');
  const header = table.getByRole('row').first().getByRole('cell');
  const texts = await header.allInnerTexts();
  const col = texts.indexOf(day);
  expect(col, `column "${day}" in timetable header ${JSON.stringify(texts)}`).toBeGreaterThan(0);
  const row = table.getByRole('row').filter({ has: page.getByRole('cell', { name: period, exact: true }) });
  return row.getByRole('cell').nth(col);
}
