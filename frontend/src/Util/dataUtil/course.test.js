import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  campusCodeMap,
  filterCommonCourses,
  getCoursesFromIds,
  getCoursesIdByDepId,
  getCourseTimesAndRooms,
  makeCourseObject,
  makeInfoPageUrl,
  makeObjFromArray,
  origin_time_key_to_new,
  roomCodeMap,
} from './course';

// Real 1151 e2e fixture (same data the e2e course server hands out).
const fixtureDir = path.resolve(import.meta.dirname, '../../../../e2e/fixtures/course-data/1151');
const [stamp] = fs.readdirSync(fixtureDir);
const all = JSON.parse(fs.readFileSync(path.join(fixtureDir, stamp, 'all.json'), 'utf8'));
const rowById = (id) => all.courses.find((r) => r[0] === id);

describe('makeCourseObject', () => {
  it('maps the positional row to named fields and parses meta JSON', () => {
    const obj = makeCourseObject(rowById('1151_132422'));
    expect(obj).toEqual({
      cos_id: '1151_132422',
      TURL: '',
      cos_cname: '競技傷害物理治療與實作(一)',
      cos_code: 'BEPT30101',
      cos_credit: '0.0',
      cos_hours: '2.0',
      cos_type: '選修',
      memo: '限有物理治療師執照者選修',
      num_limit: '40',
      reg_num: '12',
      teacher: '施怡芬、王子娟、林吟亮、黃崇舜',
      cos_time: '7IJKL-YB636',
      brief_code: '',
      lang: 0,
      meta: { cos_ename: 'Sports Physical Therapy and Practicum (I)' },
    });
  });

  it('keeps credits as strings (not numbers)', () => {
    // NOTE: cos_credit / num_limit stay strings straight from the API.
    expect(typeof makeCourseObject(rowById('1151_310122')).cos_credit).toBe('string');
  });

  it('throws on malformed meta JSON', () => {
    const row = [...rowById('1151_310122')];
    row[14] = '{oops';
    expect(() => makeCourseObject(row)).toThrow(SyntaxError);
  });

  it('yields undefined fields for short rows, but meta JSON.parse(undefined) throws', () => {
    // NOTE: a row without the 15th column blows up instead of defaulting meta.
    expect(() => makeCourseObject(['a'])).toThrow();
  });

  it('every fixture row converts', () => {
    expect(() => all.courses.map(makeCourseObject)).not.toThrow();
  });
});

describe('makeObjFromArray', () => {
  it('indexes by the given key; later duplicates win', () => {
    const rows = [{ id: 'a', v: 1 }, { id: 'b', v: 2 }, { id: 'a', v: 3 }];
    expect(rows.reduce(makeObjFromArray('id'), {})).toEqual({ a: { id: 'a', v: 3 }, b: { id: 'b', v: 2 } });
  });

  it('builds the cos_id map used by the store', () => {
    const map = all.courses.slice(0, 5).map(makeCourseObject).reduce(makeObjFromArray('cos_id'), {});
    expect(Object.keys(map)).toEqual(all.courses.slice(0, 5).map((r) => r[0]));
  });
});

describe('getCoursesIdByDepId / getCoursesFromIds', () => {
  const category = [
    [9, 'all', 'x1'],
    [9, 'all', 'x2'],
    [9, '1', 'x1'],
    [10, 'all', 'y1'],
    ['9', 'all', 'z'],
  ];

  it('collects unique course ids of one department using strict equality', () => {
    expect(getCoursesIdByDepId(category, 9)).toEqual(['x1', 'x2']);
    expect(getCoursesIdByDepId(category, 10)).toEqual(['y1']);
    expect(getCoursesIdByDepId(category, 99)).toEqual([]);
  });

  it('NOTE: does not coerce types ("9" !== 9)', () => {
    expect(getCoursesIdByDepId(category, '9')).toEqual(['z']);
  });

  it('works on the real fixture', () => {
    const ids = getCoursesIdByDepId(all.category, 9);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(rowById(id)).toBeDefined());
  });

  it('getCoursesFromIds looks ids up in a map (missing ids give undefined)', () => {
    expect(getCoursesFromIds({ a: 1, b: 2 }, ['b', 'c', 'a'])).toEqual([2, undefined, 1]);
  });
});

describe('getCourseTimesAndRooms', () => {
  const times = (cos_time) => getCourseTimesAndRooms({ cos_time });

  it('expands day + period letters into [day, period, roomCode, roomName]', () => {
    expect(times('7IJKL-YB636')).toEqual([
      [7, 'I', 'YB636', '生醫工程館636'],
      [7, 'J', 'YB636', '生醫工程館636'],
      [7, 'K', 'YB636', '生醫工程館636'],
      [7, 'L', 'YB636', '生醫工程館636'],
    ]);
  });

  it('keeps campus suffixes in the code and the name', () => {
    expect(times('2EFG-HK206[LJ]')[0]).toEqual([2, 'E', 'HK206[LJ]', '客家大樓206[LJ]']);
  });

  it('prefers a two-letter room prefix over a one-letter one', () => {
    expect(times('1A-EA101')[0][3]).toBe('工程一館101');
    expect(times('1A-E101')[0][3]).toBe('教學大樓101');
    expect(times('1A-ES201')[0][3]).toBe('電子資訊中心201');
    expect(times('1A-C101')[0][3]).toBe('竹銘館101');
  });

  it('falls back to the raw code for unknown prefixes', () => {
    expect(times('1A-ZZ9')[0]).toEqual([1, 'A', 'ZZ9', 'ZZ9']);
    // campus-only room codes such as "PE[GF]" are not in the table either
    expect(times('5EF-PE[GF]')[0]).toEqual([5, 'E', 'PE[GF]', 'PE[GF]']);
  });

  it('handles several day groups in one unit', () => {
    expect(times('1CD4CD-YL402[YM]').map((t) => t.slice(0, 2))).toEqual([
      [1, 'C'], [1, 'D'], [4, 'C'], [4, 'D'],
    ]);
  });

  it('gives an empty room when there is no room part', () => {
    expect(times('1AB-')).toEqual([
      [1, 'A', '', ''],
      [1, 'B', '', ''],
    ]);
    // a unit with no dash at all has an undefined room code
    expect(times('3AB')).toEqual([
      [3, 'A', undefined, ''],
      [3, 'B', undefined, ''],
    ]);
  });

  it('merges different rooms of the same slot with commas', () => {
    expect(times('4AB-YK436[YM],4AB-YK912[YM]')).toEqual([
      [4, 'A', 'YK436[YM],YK912[YM]', '傳統醫學大樓(甲棟)436[YM],傳統醫學大樓(甲棟)912[YM]'],
      [4, 'B', 'YK436[YM],YK912[YM]', '傳統醫學大樓(甲棟)436[YM],傳統醫學大樓(甲棟)912[YM]'],
    ]);
  });

  it('merges identical slots even from different units', () => {
    expect(times('1A-M101,1A-M102')).toEqual([[1, 'A', 'M101,M102', '管理館101,管理館102']]);
  });

  it('returns slots in first-seen order across units', () => {
    expect(times('1CD4CD-YL402[YM]').length).toBe(4);
    expect(times('1G-ED116[GF],4G-ED116[GF]').map((t) => `${t[0]}${t[1]}`)).toEqual(['1G', '4G']);
  });

  it('empty string yields no real slots', () => {
    // NOTE: ''.split(',') -> [''] -> unit '' has no letters -> nothing is pushed
    expect(times('')).toEqual([]);
  });

  it('parses every course time in the 1151 fixture without throwing and with sane slots', () => {
    let slots = 0;
    for (const row of all.courses) {
      for (const [d, p] of getCourseTimesAndRooms({ cos_time: row[11] })) {
        expect(Number.isInteger(d)).toBe(true);
        expect(p).toMatch(/^[A-Z]$/);
        slots++;
      }
    }
    expect(slots).toBeGreaterThan(1000);
  });

  it('room table sanity: all room-code keys are 1-2 uppercase letters', () => {
    expect(Object.keys(roomCodeMap).every((k) => /^[A-Z]{1,2}$/.test(k))).toBe(true);
    expect(campusCodeMap.GF).toBe('新竹光復校區');
  });
});

describe('origin_time_key_to_new', () => {
  it('translates the legacy 1-7/MNABCDXEFGHYIJKL keys', () => {
    // 1->M 2->T 3->W 4->R 5->F 6->S 7->U ; M->y N->z A->1 B->2 C->3 D->4 X->n E->5 F->6 G->7 H->8 Y->9 I->a J->b K->c L->d
    expect(origin_time_key_to_new('7IJKL-YB636')).toBe('Uabcd-YB636');
    expect(origin_time_key_to_new('1MNABCDXEFGHY')).toBe('Myz1234n56789');
  });

  it('maps every legacy key to a distinct new key', () => {
    const origin = '1234567MNABCDXEFGHYIJKL';
    const out = origin_time_key_to_new(origin);
    expect(out).toBe('MTWRFSUyz1234n56789abcd');
    expect(new Set(out).size).toBe(origin.length);
  });

  it('only touches the time part before the first dash of each entry', () => {
    expect(origin_time_key_to_new('2EFG-HK206[LJ],4AB-YK436[YM]')).toBe('T567-HK206[LJ],R12-YK436[YM]');
  });

  it('keeps extra dash-separated parts', () => {
    expect(origin_time_key_to_new('1A-B-C')).toBe('M1-B-C');
  });

  it('turns unknown characters into the string "undefined"', () => {
    // NOTE: characters not in the legacy alphabet (e.g. lowercase) map to undefined; join() renders ''.
    expect(origin_time_key_to_new('1z-R1')).toBe('M-R1');
  });
});

describe('makeInfoPageUrl', () => {
  it('splits year/semester and course number', () => {
    expect(makeInfoPageUrl('1151_132422')).toBe(
      'https://timetable.nycu.edu.tw/?r=main/crsoutline&Acy=115&Sem=1&CrsNo=132422&lang=zh-tw',
    );
    expect(makeInfoPageUrl('1092_5001')).toContain('Acy=109&Sem=2&CrsNo=5001');
  });
});

describe('filterCommonCourses', () => {
  const categoryMap = { 通識: { 所有通識: 192, 舊制: null, '核心-人文': 194 }, 其他: { x: 1 } };
  const courses = [{ cos_id: 'a' }, { cos_id: 'b' }, { cos_id: 'c' }];

  it('keeps courses listed under a 通識 category id', () => {
    const category = [[192, 'all', 'a'], ['194', '1', 'b'], [5, 'all', 'c']];
    expect(filterCommonCourses(courses, categoryMap, category)).toEqual([{ cos_id: 'a' }, { cos_id: 'b' }]);
  });

  it('NOTE: category ids are coerced with Number() but null map values never match', () => {
    const category = [[null, 'all', 'a']];
    // Number(null) === 0 which is not in [192, null, 194]
    expect(filterCommonCourses(courses, categoryMap, category)).toEqual([]);
  });

  it('works on the real fixture: exactly the courses listed under any 通識 category', () => {
    const rows = all.courses.map(makeCourseObject);
    const category = all.category.map((c) => [Number(c[0]), c[1], c[2]]);
    const common = filterCommonCourses(rows, all.category_map, category);
    expect(common.length).toBeGreaterThan(0);
    expect(common.length).toBeLessThan(rows.length);
    const ids = Object.values(all.category_map['通識']).filter((v) => v !== null);
    const expected = new Set(category.filter((c) => ids.includes(c[0])).map((c) => c[2]));
    expect(new Set(common.map((c) => c.cos_id))).toEqual(new Set([...expected].filter((id) => rows.some((r) => r.cos_id === id))));
  });
});
