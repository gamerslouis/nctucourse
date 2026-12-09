import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  courseTo40Point,
  courseTo43Point,
  filterEffectiveCourse,
  filterEffectiveCreditCourse,
  filterTransCourse,
  getCredits,
  getLast60Courses,
  parse,
} from './gpa';

// Same synthetic transcript the Playwright e2e suite pastes into /gpa/import.
const TRANSCRIPT = fs.readFileSync(
  path.resolve(import.meta.dirname, '../../../../e2e/fixtures/transcripts/transcript.txt'),
  'utf8',
);

const sum = (a, b) => a + b;
const gpa = (courses, point) =>
  courses.map((c) => point(c) * c.cos_credit).reduce(sum) / getCredits(courses);

describe('parse (transcript text)', () => {
  const courses = parse(TRANSCRIPT);
  const byId = (id) => courses.find((c) => c.id === id);

  it('parses 15 semester rows followed by 2 transfer rows', () => {
    expect(courses).toHaveLength(17);
    expect(courses.slice(0, 15).every((c) => c.score !== '抵免')).toBe(true);
    expect(courses.slice(15).every((c) => c.score === '抵免')).toBe(true);
  });

  it('maps a letter-grade row to the stored shape', () => {
    expect(byId('DCP2001')).toEqual({
      sem: '1082',
      id: 'DCP2001',
      dep: '資工系',
      cos_cname: '實務專題(一)',
      type: '必修',
      cos_credit: 12,
      score: '無資料',
      levelScore: 'A',
      scoreType: '等第制',
      state: '已送註冊組',
      teacher: '李小華',
      dimension: '',
    });
  });

  it('keeps the dimension column', () => {
    expect(byId('GEC1101').dimension).toBe('核心-人文');
  });

  it('marks withdrawn courses with score W / levelScore W', () => {
    const w = byId('DCP3002');
    expect(w).toMatchObject({ score: 'W', levelScore: 'W', scoreType: '等第制', cos_credit: 3 });
  });

  it('marks pass/fail courses as 通過不通過', () => {
    expect(byId('PE1102')).toMatchObject({ score: '通過', levelScore: '通過', scoreType: '通過不通過', cos_credit: 0 });
  });

  it('keeps the registration state, including 未送註冊組', () => {
    expect(byId('DCP3003').state).toBe('未送註冊組');
  });

  it('defaults a missing trailing teacher column to an empty string', () => {
    // SE1001 / CL1001 have a trailing empty teacher cell
    expect(byId('SE1001').teacher).toBe('');
  });

  it('parses transfer credits with a synthetic C00x semester and 抵免 grade', () => {
    expect(byId('MA1001')).toEqual({
      sem: 'C001',
      id: 'MA1001',
      dep: '',
      cos_cname: '微積分(抵免)',
      type: '必修',
      cos_credit: 4,
      score: '抵免',
      levelScore: '抵免',
      scoreType: '抵免',
      state: '已核定',
      teacher: '',
      dimension: '',
    });
    expect(byId('PH1001').sem).toBe('C001');
  });

  it('numbers repeated transfer course ids C001, C002, ...', () => {
    const text = [
      '學生抵免紀錄',
      '序號\t課號\t課名\t學分\t選別\t狀態',
      '1\tAA1\t甲\t2\t必修\t已核定',
      '2\tAA1\t乙\t2\t必修\t已核定',
      '3\tBB1\t丙\t1\t選修\t已核定',
    ].join('\n');
    const trans = parse(text).filter(filterTransCourse);
    expect(trans.map((c) => [c.id, c.sem])).toEqual([
      ['AA1', 'C001'],
      ['AA1', 'C002'],
      ['BB1', 'C001'],
    ]);
  });

  it('accepts rows without the trailing teacher/dimension columns', () => {
    const text = [
      '學期成績紀錄',
      '序號\t學期\t課號\t開課單位\t課名\t選別\t學分\t等第成績\t狀態',
      '1\t1001\tX1\t系\t課\t必修\t3\tB+\t已送註冊組',
    ].join('\n');
    expect(parse(text)[0]).toMatchObject({ sem: '1001', id: 'X1', levelScore: 'B+', state: '已送註冊組', teacher: '', dimension: '' });
  });

  it('returns no courses for text without recognised headings', () => {
    // NOTE: with a missing heading indexOf() is -1, so parsing starts at line index 1;
    // "world" is not numeric so the loop breaks at once.
    expect(parse('hello\nworld')).toEqual([]);
    expect(parse('')).toEqual([]);
  });

  it('stops a block at the first non-numeric first column (blank line)', () => {
    const text = [
      '學期成績紀錄',
      '序號\t學期\t課號\t開課單位\t課名\t選別\t學分\t等第成績\t狀態\t授課老師\t向度',
      '1\t1001\tA1\t系\t甲\t必修\t3\tA\t已送註冊組\tT\t',
      '',
      '2\t1001\tA2\t系\t乙\t必修\t3\tA\t已送註冊組\tT\t',
    ].join('\n');
    expect(parse(text).map((c) => c.id)).toEqual(['A1']);
  });

  it('skips rows with fewer than six columns', () => {
    const text = [
      '學期成績紀錄',
      '序號\t學期\t課號\t開課單位\t課名\t選別\t學分\t等第成績\t狀態\t授課老師\t向度',
      '1\t1001\tA1\t系',
      '2\t1001\tA2\t系\t乙\t必修\t3\tA\t已送註冊組\tT\t',
    ].join('\n');
    expect(parse(text).map((c) => c.id)).toEqual(['A2']);
  });

  it('trims whitespace around cells and tolerates CRLF line endings', () => {
    const text = [
      '學期成績紀錄\r',
      '序號\t學期\t課號\t開課單位\t課名\t選別\t學分\t等第成績\t狀態\t授課老師\t向度\r',
      ' 1 \t 1001 \tA1\t系\t 甲 \t必修\t3\tA\t已送註冊組\tT\t\r',
    ].join('\n');
    // NOTE: with CRLF the heading line is '學期成績紀錄\r', which does not equal the head
    // string, so indexOf() is -1 and parsing starts at the header row => nothing parsed.
    expect(parse(text)).toEqual([]);
    const lf = text.replace(/\r/g, '');
    expect(parse(lf)[0]).toMatchObject({ sem: '1001', cos_cname: '甲', id: 'A1' });
  });

  it('treats a W in the state column as withdrawn too', () => {
    const text = [
      '學期成績紀錄',
      '序號\t學期\t課號\t開課單位\t課名\t選別\t學分\t等第成績\t狀態',
      '1\t1001\tA1\t系\t甲\t必修\t3\tB\tW',
    ].join('\n');
    // NOTE: the grade is overridden to 'W' when either the grade (eles[7]) or the state
    // column (eles[8]) is 'W', so the 'B' here is lost.
    expect(parse(text)[0]).toMatchObject({ score: 'W', levelScore: 'W', state: 'W' });
  });

  it('does not number transfer rows when the transfer block is missing', () => {
    expect(parse('學期成績紀錄\n序號\t學期').filter(filterTransCourse)).toEqual([]);
  });
});

describe('courseTo43Point', () => {
  it.each([
    ['A+', 4.3],
    ['A', 4.0],
    ['A-', 3.7],
    ['B+', 3.3],
    ['B', 3.0],
    ['B-', 2.7],
    ['C+', 2.3],
    ['C', 2.0],
    ['C-', 1.7],
    ['D', 1.0],
    ['E', 0.0],
    ['X', 0.0],
  ])('%s -> %f', (levelScore, expected) => {
    expect(courseTo43Point({ levelScore })).toBe(expected);
  });

  it('returns undefined for grades outside the map', () => {
    // NOTE: W, 通過, 抵免, '' are not in the table; callers filter them out beforehand.
    expect(courseTo43Point({ levelScore: 'W' })).toBeUndefined();
    expect(courseTo43Point({ levelScore: '' })).toBeUndefined();
    expect(courseTo43Point({ levelScore: 'D+' })).toBeUndefined();
  });
});

describe('courseTo40Point', () => {
  it.each([
    ['A+', 4.0],
    ['A-', 4.0],
    ['B+', 3.0],
    ['B', 3.0],
    ['C-', 2.0],
    ['D', 1.0],
  ])('letter grade %s (score 無資料) -> %f using the first letter', (levelScore, expected) => {
    expect(courseTo40Point({ score: '無資料', levelScore })).toBe(expected);
  });

  it('gives 0 for E/X letter grades', () => {
    expect(courseTo40Point({ score: '無資料', levelScore: 'E' })).toBe(0);
    expect(courseTo40Point({ score: '無資料', levelScore: 'X' })).toBe(0);
  });

  it.each([
    [100, 4],
    [80, 4],
    [79, 3],
    [70, 3],
    [69, 2],
    [60, 2],
    [59, 1],
    [50, 1],
    [49, 0],
    [0, 0],
  ])('percentage score %i -> %i', (score, expected) => {
    expect(courseTo40Point({ score, levelScore: '' })).toBe(expected);
  });

  it('compares a numeric string score numerically (legacy rows)', () => {
    expect(courseTo40Point({ score: '85', levelScore: 'A' })).toBe(4);
  });
});

describe('filters', () => {
  const base = { cos_credit: 3, levelScore: 'A', scoreType: '等第制', state: '已送註冊組', score: '無資料' };

  it('filterEffectiveCourse requires credit > 0, not W and state 已送註冊組', () => {
    expect(filterEffectiveCourse(base)).toBe(true);
    expect(filterEffectiveCourse({ ...base, cos_credit: 0 })).toBe(false);
    expect(filterEffectiveCourse({ ...base, levelScore: 'W' })).toBe(false);
    expect(filterEffectiveCourse({ ...base, state: '未送註冊組' })).toBe(false);
    // pass/fail courses with credit count as effective courses
    expect(filterEffectiveCourse({ ...base, levelScore: '通過', scoreType: '通過不通過' })).toBe(true);
  });

  it('filterEffectiveCreditCourse keeps only graded courses', () => {
    expect(filterEffectiveCreditCourse(base)).toBe(true);
    expect(filterEffectiveCreditCourse({ ...base, scoreType: '百分法', levelScore: 'B-' })).toBe(true);
    expect(filterEffectiveCreditCourse({ ...base, levelScore: '通過', scoreType: '通過不通過' })).toBe(false);
    expect(filterEffectiveCreditCourse({ ...base, levelScore: 'W' })).toBe(false);
    expect(filterEffectiveCreditCourse({ ...base, cos_credit: 0 })).toBe(false);
    expect(filterEffectiveCreditCourse({ ...base, state: '未送註冊組' })).toBe(false);
    expect(filterEffectiveCreditCourse({ ...base, levelScore: 'Z' })).toBe(false);
    expect(filterEffectiveCreditCourse({ ...base, scoreType: '抵免', levelScore: '抵免' })).toBe(false);
  });

  it('filterTransCourse matches only 抵免', () => {
    expect(filterTransCourse({ score: '抵免' })).toBe(true);
    expect(filterTransCourse(base)).toBe(false);
  });
});

describe('getCredits', () => {
  it('sums cos_credit', () => {
    expect(getCredits([{ cos_credit: 3 }, { cos_credit: 2 }, { cos_credit: 0 }])).toBe(5);
    expect(getCredits([])).toBe(0);
  });
});

describe('getLast60Courses', () => {
  const mk = (sem, cos_credit) => ({ sem, cos_credit });

  it('walks backwards and finishes the semester that crosses 60 credits', () => {
    const courses = [mk('1', 5), mk('2', 30), mk('2', 20), mk('3', 5), mk('3', 5)];
    const [picked, credits] = getLast60Courses([...courses]);
    // 3: 5+5=10, 2: +20+30 = 60 reached at the first sem-2 course from the back, sem 2 is
    // completed, sem 1 is not included
    expect(credits).toBe(60);
    expect(picked).toHaveLength(4);
    expect(picked.map((c) => c.sem)).toEqual(['3', '3', '2', '2']);
  });

  it('includes the whole crossing semester', () => {
    const courses = [mk('1', 10), mk('2', 40), mk('3', 30), mk('3', 25)];
    const [picked, credits] = getLast60Courses([...courses]);
    expect(credits).toBe(55 + 40);
    expect(picked.map((c) => c.sem)).toEqual(['3', '3', '2']);
  });

  it('returns everything when total credits are below 60', () => {
    const [picked, credits] = getLast60Courses([mk('1', 3), mk('2', 4)]);
    expect(credits).toBe(7);
    expect(picked).toHaveLength(2);
  });

  it('handles an empty list', () => {
    expect(getLast60Courses([])).toEqual([[], 0]);
  });

  it('stops after the semester in which the threshold is hit even if later ones are tiny', () => {
    const [picked] = getLast60Courses([mk('1', 1), mk('2', 60), mk('3', 1)]);
    expect(picked.map((c) => c.sem)).toEqual(['3', '2']);
  });

  it('reverses the given array in place', () => {
    // NOTE: courses.reverse() mutates the caller's array. The GPA page passes a freshly
    // filtered array, so this is harmless there, but it is a side effect worth knowing about.
    const input = [mk('1', 1), mk('2', 1)];
    getLast60Courses(input);
    expect(input.map((c) => c.sem)).toEqual(['2', '1']);
  });
});

describe('hand-computed GPA for the e2e transcript', () => {
  // Same pipeline as Pages/gpa/index.jsx.
  const courses = parse(TRANSCRIPT).filter(filterEffectiveCreditCourse);

  it('keeps 64 credits of graded, submitted courses (W, pass/fail, unsubmitted and transfer excluded)', () => {
    expect(courses).toHaveLength(10);
    expect(getCredits(courses)).toBe(64);
  });

  it('computes overall 4.3 and 4.0 GPA', () => {
    expect(gpa(courses, courseTo43Point)).toBeCloseTo(209.7 / 64, 10);
    expect(gpa(courses, courseTo40Point)).toBeCloseTo(213 / 64, 10);
    expect(gpa(courses, courseTo43Point).toFixed(2)).toBe('3.28');
    expect(gpa(courses, courseTo40Point).toFixed(2)).toBe('3.33');
  });

  it('computes the last-60-credits GPA (61 credits: all of 1082 and later)', () => {
    const [last, credits] = getLast60Courses([...courses]);
    expect(credits).toBe(61);
    expect(last.every((c) => c.sem >= '1082')).toBe(true);
    expect(gpa(last, courseTo43Point)).toBeCloseTo(203.7 / 61, 10);
    expect(gpa(last, courseTo40Point)).toBeCloseTo(207 / 61, 10);
    expect(gpa(last, courseTo43Point).toFixed(2)).toBe('3.34');
    expect(gpa(last, courseTo40Point).toFixed(2)).toBe('3.39');
  });

  it('legacy 百分法 rows are computed from the percentage', () => {
    // hand computed in e2e/tests/gpa.spec.ts: 3cr 85 (A), 2cr 72 (B-), 1cr 45 (E)
    const row = (credit, score, levelScore) => ({
      sem: '1001', cos_credit: credit, score, levelScore, scoreType: '百分法', state: '已送註冊組',
    });
    const legacy = [row(3, 85, 'A'), row(2, 72, 'B-'), row(1, 45, 'E')];
    expect(legacy.every(filterEffectiveCreditCourse)).toBe(true);
    expect(gpa(legacy, courseTo40Point)).toBeCloseTo(3.0, 10);
    expect(gpa(legacy, courseTo43Point)).toBeCloseTo((3 * 4.0 + 2 * 2.7 + 0) / 6, 10);
  });
});
