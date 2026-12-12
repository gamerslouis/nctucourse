import { test, expect } from './fixtures';
import { GPA, HISTORY, TRANSCRIPT, importTranscriptViaUi } from './support/transcript';

/** The score paper next to a title like "Overall 4.0". */
const scoreCard = (page: import('@playwright/test').Page, title: string) =>
  page.getByText(title, { exact: true }).locator('..');

test.describe('GPA import and calculators', () => {
  test('pasting a transcript previews the parsed rows, uploads, then GPA and history pages show hand-computed numbers', async ({ page }) => {
    await page.goto('/gpa/import?redir=gpa');
    await page.getByRole('textbox').fill(TRANSCRIPT);
    await page.getByRole('button', { name: '解析' }).click();

    // preview: 15 semester rows + 2 transfer rows are parsed; nothing to remove yet
    const preview = page.getByRole('heading', { name: '即將匯入' }).locator('..');
    await expect(preview.getByRole('row')).toHaveCount(1 + 15 + 2 + 1 + 0); // header, rows, header of the "remove" table
    await expect(preview.getByRole('row', { name: /實務專題\(一\)/ })).toContainText('1082');
    await expect(preview.getByRole('row', { name: /實務專題\(一\)/ })).toContainText('A');
    // transfer credits get a synthetic "C00x" semester and 抵免 as grade
    await expect(preview.getByRole('row', { name: /微積分\(抵免\)/ })).toContainText('C001');
    await expect(preview.getByRole('row', { name: /微積分\(抵免\)/ })).toContainText('抵免');
    // letter-grade courses are stored without a percentage score: "無資料"
    await expect(preview.getByRole('row', { name: /計算機概論/ })).toContainText('無資料');
    await expect(preview.getByRole('row', { name: /作業系統/ })).toContainText('W');

    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '送出' }).click();
    await page.waitForURL(/\/gpa$/);

    await expect(page.getByRole('heading', { name: 'GPA 計算機' })).toBeVisible();
    await expect(scoreCard(page, 'Overall 4.0')).toContainText(GPA.overall40);
    await expect(scoreCard(page, 'Overall 4.3')).toContainText(GPA.overall43);
    await expect(scoreCard(page, `Last 60 Credits 4.0 (${GPA.last60Credits})`)).toContainText(GPA.last6040);
    await expect(scoreCard(page, `Last 60 Credits 4.3 (${GPA.last60Credits})`)).toContainText(GPA.last6043);

    // /coursehistory
    await page.goto('/coursehistory');
    await expect(page.getByText(`總計: ${HISTORY.courses} 門課 實得 ${HISTORY.credits} 學分`)).toBeVisible();
    const rows = page.getByRole('row');
    await expect(rows).toHaveCount(HISTORY.courses + 1);
    await expect(rows.filter({ hasText: '網路概論' })).toContainText('B+');
    await expect(rows.filter({ hasText: '普通物理(抵免)' })).toContainText('抵免');

    // reload keeps the numbers (they come from the backend)
    await page.goto('/gpa');
    await expect(scoreCard(page, 'Overall 4.3')).toContainText(GPA.overall43);
  });

  test('without imported history the GPA page shows zeros and the history page is empty', async ({ page }) => {
    await page.goto('/gpa');
    await expect(scoreCard(page, 'Overall 4.0')).toContainText('0.00');
    await expect(scoreCard(page, 'Overall 4.3')).toContainText('0.00');
    await page.goto('/coursehistory');
    await expect(page.getByText('總計: 0 門課 實得 0 學分')).toBeVisible();
  });

  test('invalid transcript text is rejected', async ({ page }) => {
    await page.goto('/gpa/import');
    await page.getByRole('button', { name: '解析' }).click(); // empty
    await expect(page.getByText('無效的成績紀錄!')).toBeVisible();
    await page.getByRole('textbox').fill('hello\nworld');
    await page.getByRole('button', { name: '解析' }).click();
    await expect(page.getByText('無效的成績紀錄!').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: '即將匯入' })).toHaveCount(0);
  });

  test('re-importing offers to merge with previously imported data and lists removed rows', async ({ page }) => {
    await importTranscriptViaUi(page, 'coursehistory');
    // second import without the last semester-block row -> that course is listed under "即將移除"
    const shortened = TRANSCRIPT.split('\n').filter((l) => !l.includes('CL1001')).join('\n');
    await page.goto('/gpa/import');
    await page.getByRole('textbox').fill(shortened);
    await page.getByRole('button', { name: '解析' }).click();
    await expect(page.getByLabel(/合併已匯入分數資料/)).toBeChecked();
    const removal = page.getByRole('heading', { name: '即將移除' }).locator('..');
    await expect(removal.getByRole('row', { name: /社團活動/ })).toBeVisible();
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '送出' }).click();
    await page.waitForURL((u) => u.pathname === '/');
    await page.goto('/coursehistory');
    await expect(page.getByText(`總計: ${HISTORY.courses - 1} 門課`)).toBeVisible();
  });

  test('legacy stored data (百分法 percentage scores) is calculated from the percentage', async ({ page, api }) => {
    // Rows as stored by older versions of the importer. Hand computed:
    //  3cr score 85 (A)  -> 4.0 / 4.0 ; 2cr score 72 (B-) -> 3.0 / 2.7 ; 1cr score 45 (E) -> 0 / 0
    //  4.0: (3*4 + 2*3 + 0)/6 = 3.00 ; 4.3: (3*4.0 + 2*2.7 + 0)/6 = 2.90 ; all 6 credits are "last 60"
    const row = (id: string, sem: string, credit: number, score: number, level: string) => ({
      sem, id, dep: '', cos_cname: `舊資料${id}`, type: '必修', cos_credit: credit, score, levelScore: level,
      scoreType: '百分法', state: '已送註冊組', teacher: '', dimension: '',
    });
    const data = [row('L1', '1001', 3, 85, 'A'), row('L2', '1001', 2, 72, 'B-'), row('L3', '1002', 1, 45, 'E')];
    const res = await api.post('/api/accounts/courses_history/', { data: { data: JSON.stringify(data) } });
    expect(res.status()).toBe(200);

    await page.goto('/gpa');
    await expect(scoreCard(page, 'Overall 4.0')).toContainText('3.00');
    await expect(scoreCard(page, 'Overall 4.3')).toContainText('2.90');
    await expect(scoreCard(page, 'Last 60 Credits 4.0 (6)')).toContainText('3.00');
    await page.goto('/coursehistory');
    await expect(page.getByText('總計: 3 門課 實得 6 學分')).toBeVisible();
  });

  test('deep links /gpa and /coursehistory work on first load and after reload', async ({ page, api }) => {
    const data = [{
      sem: '1001', id: 'D1', dep: '', cos_cname: '深連結課', type: '必修', cos_credit: 2, score: 90, levelScore: 'A+',
      scoreType: '百分法', state: '已送註冊組', teacher: '', dimension: '',
    }];
    await api.post('/api/accounts/courses_history/', { data: { data: JSON.stringify(data) } });
    // 2cr A+ => 4.0 scale: 4.00, 4.3 scale: 4.30
    for (const path of ['/gpa', '/coursehistory']) {
      await page.goto(path);
      await page.reload();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
    await page.goto('/gpa');
    await page.reload();
    await expect(scoreCard(page, 'Overall 4.3')).toContainText('4.30');
    await expect(scoreCard(page, 'Overall 4.0')).toContainText('4.00');
    await page.goto('/coursehistory');
    await page.reload();
    await expect(page.getByRole('row', { name: /深連結課/ })).toBeVisible();
  });
});
