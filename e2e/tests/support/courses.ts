import fs from 'node:fs';
import path from 'node:path';
import { courseDataDir, semester } from '../../harness/env.mjs';

/** A course from the committed 1151 crawl (fixtures/course-data), used as test data. */
export interface CourseFixture {
  id: string; // e.g. 1151_537703
  code: string; // numeric part used by the search box
  name: string;
  teacher: string;
  time: string; // raw cos_time (legacy codes), e.g. 2BCD-M
  credit: number;
  /** What the UI shows with the default "new time code" setting. */
  display: string; // e.g. T234-M
  /** Timetable position with new time codes: weekday header text + period labels. */
  day: string;
  periods: string[];
  slots: number;
}

// legacy -> new time codes (same mapping as frontend Util/dataUtil/course.js, restated here so the
// expectations do not depend on app code)
const OLD = '1234567MNABCDXEFGHYIJKL';
const NEW = 'MTWRFSUyz1234n56789abcd';
function toNew(cosTime: string) {
  const [unit, room = ''] = cosTime.split(',')[0].split('-');
  const chars = [...unit].map((ch) => NEW[OLD.indexOf(ch)]);
  return { display: `${chars.join('')}-${room}`, day: chars[0], periods: chars.slice(1), slots: chars.length - 1 };
}

function load(): Map<string, CourseFixture> {
  const semDir = path.join(courseDataDir, semester);
  const [stamp] = fs.readdirSync(semDir).sort().reverse();
  const all = JSON.parse(fs.readFileSync(path.join(semDir, stamp, 'all.json'), 'utf8'));
  const map = new Map<string, CourseFixture>();
  for (const c of all.courses as string[][]) {
    map.set(c[0], {
      id: c[0], code: c[0].split('_')[1], name: c[2], teacher: c[10], time: c[11], credit: Number(c[4]),
      ...toNew(c[11]),
    });
  }
  return map;
}
const db = load();

export function course(id: string): CourseFixture {
  const c = db.get(id);
  if (!c) throw new Error(`course ${id} not in fixture data; refresh tests/support/courses.ts picks`);
  return c;
}

// Hand-picked courses (all unique by code). Times use the legacy codes of the crawler
// (digit = weekday 1-7, letters = periods MNABCDXEFGHYIJKL).
/** Tuesday B,C,D, room 管理館 (cos_time 2BCD-M, shown as T234-M) */
export const WEEKDAY_COURSE = course('1151_537703');
/** Saturday C,D (cos_time 6CD-) - weekend course */
export const WEEKEND_COURSE = course('1151_112511');
/** Saturday X,E in room A402 (cos_time 6XE-A402[GF]) - weekend course with a room */
export const WEEKEND_ROOM_COURSE = course('1151_537913');
/** Monday F,G,H (1FGH-), non general-education */
export const MONDAY_COURSE = course('1151_910266');
/** Thursday I,J (4IJ-), belongs to the general-education (通識) categories */
export const COMMON_COURSE = course('1151_557912');
/** Thursday I,J,K (4IJK-CS), NOT in a general-education category (so "找通識" must skip it) */
export const THURSDAY_NON_COMMON_COURSE = course('1151_410026');
