import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { e2eRoot } from '../../harness/env.mjs';

/** Synthetic transcript in the registrar copy/paste format (tab separated). See fixtures README. */
export const TRANSCRIPT = fs.readFileSync(path.join(e2eRoot, 'fixtures', 'transcripts', 'transcript.txt'), 'utf8');

/**
 * Expected values, computed by hand from fixtures/transcripts/transcript.txt.
 *
 * GPA courses (letter grade, 已送註冊組, credit > 0), in file order:
 *   1081 C 3cr | 1082 A 12, B+ 12, A- 12, B- 12 | 1091 A+ 3, A 3 | 1092 B- 2, C 4 | 1101 D 1  => 64 credits
 * (W, 通過 and the 未送註冊組 course are excluded; transfer credits do not enter the GPA)
 *   4.3 scale: 3*2.0 + 12*(4.0+3.3+3.7+2.7) + (3*4.3 + 3*4.0 + 2*2.7 + 4*2.0 + 1*1.0) = 6 + 164.4 + 39.3 = 209.7
 *   4.0 scale: 3*2   + 12*(4  +3  +4  +3  ) + (3*4   + 3*4   + 2*3   + 4*2   + 1*1  ) = 6 + 168   + 39   = 213
 *   Overall 4.3 = 209.7/64 = 3.2766, Overall 4.0 = 213/64 = 3.3281
 *   Last 60 credits: walking backwards, 13 credits (1091-1101) + 48 (1082) = 61 >= 60, so the
 *   whole 1082 semester is included and 1081 is not:
 *   Last60 4.3 = 203.7/61 = 3.3393, Last60 4.0 = 207/61 = 3.3934
 */
export const GPA = {
  overall40: '3.33',
  overall43: '3.28',
  last60Credits: 61,
  last6040: '3.39',
  last6043: '3.34',
};

/** /coursehistory totals: 15 semester rows + 2 transfer rows; 64 effective + 7 transferred credits. */
export const HISTORY = { courses: 17, credits: 71 };

/** Pastes the transcript into /gpa/import, parses, confirms and uploads it. Ends on `/<redir>`. */
export async function importTranscriptViaUi(page: Page, redir = 'gpa', text = TRANSCRIPT) {
  await page.goto(`/gpa/import?redir=${redir}`);
  await page.getByRole('textbox').fill(text);
  await page.getByRole('button', { name: '解析' }).click();
  await expect(page.getByRole('heading', { name: '即將匯入' })).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '送出' }).click();
  await page.waitForURL(new RegExp(`/${redir}$`));
}
