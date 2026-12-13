import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FETCH_STATUS,
  addCollectCourse,
  clearAllUserCourse,
  fetchDatabase,
  fetchUserCollect,
  fetchUserInfo,
  loadSavedSettings,
  removeCollectCourse,
  searchTimeCourses,
  setNickname,
  toggleCollectCourseVisible,
  updateSetting,
} from './index';
import { loadCourseData } from '../../test/fixtures';

vi.mock('axios');

// Small slice of the real 1151 e2e course data in the shape the course server returns.
const full = loadCourseData();
const courses = full.courses.slice(0, 5);
const ids = new Set(courses.map((r) => r[0]));
const makeData = () => structuredClone({
  courses,
  // course server sends category ids as strings in some versions; keep both shapes
  category: full.category.filter((c) => ids.has(c[2])).slice(0, 8).map((c) => [String(c[0]), c[1], c[2]]),
  category_map: full.category_map,
});

const DB_URL = 'http://course.test/1151/all.json';
const type = (t) => (call) => call[0]?.type === t;

// Collects the dispatched plain actions.
const setup = () => {
  const dispatch = vi.fn();
  const dbStores = () => dispatch.mock.calls.filter(type('COURSE_SIM/DATABASE/STORE')).map((c) => c[0].payload);
  const lastDb = () => dbStores().at(-1);
  const thunks = () => dispatch.mock.calls.filter((c) => typeof c[0] === 'function');
  return { dispatch, dbStores, lastDb, thunks };
};

// Routes axios.get by URL.
const routeGet = (routes) => {
  axios.get.mockImplementation((url, config) => {
    const handler = routes[url] ?? routes[url.split('?')[0]];
    if (!handler) return Promise.reject(new Error(`unexpected GET ${url}`));
    return typeof handler === 'function' ? handler(url, config) : Promise.resolve(handler);
  });
};

const apiRoute = (sem = '1151', url = DB_URL) => Promise.resolve({ data: { url, sem } });

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('fetchDatabase', () => {
  it('first resets collect, timetable and database state', () => {
    const { dispatch } = setup();
    axios.get.mockReturnValue(new Promise(() => {}));
    fetchDatabase()(dispatch);
    const [collect, timetable, db] = dispatch.mock.calls.map((c) => c[0]);
    expect(collect).toMatchObject({ type: 'COURSE_SIM/COLLECT/COURSE_IDS/STORE', payload: [] });
    expect(timetable.type).toBe('COURSE_SIM/TIMETABLE/COURSE_IDS/STORE');
    expect(timetable.payload).toEqual(new Set());
    expect(db).toMatchObject({
      type: 'COURSE_SIM/DATABASE/STORE',
      payload: { status: FETCH_STATUS.IDLE, category: [], courses: {}, categoryMap: {} },
    });
  });

  it('asks the API for the semester index, with ?sem= when given', () => {
    axios.get.mockReturnValue(new Promise(() => {}));
    fetchDatabase()(vi.fn());
    expect(axios.get).toHaveBeenLastCalledWith('/api/simulation/all/');
    fetchDatabase('1151')(vi.fn());
    expect(axios.get).toHaveBeenLastCalledWith('/api/simulation/all/?sem=1151');
  });

  describe('cache miss', () => {
    it('downloads the data without credentials, stores it and caches it', async () => {
      const { dispatch, lastDb, thunks } = setup();
      const data = makeData();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data } });

      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));

      expect(axios.get).toHaveBeenCalledWith(DB_URL, { withCredentials: false });
      const db = lastDb();
      expect(Object.keys(db.courses)).toEqual(courses.map((r) => r[0]));
      expect(db.courses[courses[0][0]].cos_cname).toBe(courses[0][2]);
      expect(db.courses[courses[0][0]].meta).toEqual(JSON.parse(courses[0][14]));
      expect(db.category.every((c) => typeof c[0] === 'number')).toBe(true);
      expect(db.categoryMap).toEqual(full.category_map);

      expect(JSON.parse(window.localStorage.getItem('database_map'))).toEqual({ 1151: DB_URL });
      // NOTE: category ids are converted to numbers in place before caching, so the cached
      // copy differs from the server payload only in that.
      const expected = makeData();
      expected.category.forEach((c) => { c[0] = Number(c[0]); });
      expect(JSON.parse(window.localStorage.getItem('db_cache_1151'))).toEqual(expected);
      // the user's collection is requested afterwards (a thunk is dispatched)
      expect(thunks()).toHaveLength(1);
    });

    it('two concurrent dispatches share one download of the data file', async () => {
      const { dispatch, lastDb } = setup();
      let release;
      const gate = new Promise((r) => { release = r; });
      routeGet({
        '/api/simulation/all/': apiRoute(),
        [DB_URL]: () => gate.then(() => ({ data: makeData() })),
      });

      fetchDatabase('1151')(dispatch);
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(axios.get).toHaveBeenCalledWith(DB_URL, { withCredentials: false }));
      await new Promise((r) => setTimeout(r, 20)); // let the second dispatch reach its download step
      release();
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));

      expect(axios.get.mock.calls.filter((c) => c[0] === DB_URL)).toHaveLength(1);
      expect(Object.keys(lastDb().courses)).toEqual(courses.map((r) => r[0]));
    });

    it('a later dispatch after a failed download downloads again', async () => {
      const { dispatch, lastDb } = setup();
      let fail = true;
      routeGet({
        '/api/simulation/all/': apiRoute(),
        [DB_URL]: () => (fail ? Promise.reject(new Error('net')) : Promise.resolve({ data: makeData() })),
      });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(console.log).toHaveBeenCalled());
      fail = false;
      window.localStorage.clear();
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(axios.get.mock.calls.filter((c) => c[0] === DB_URL)).toHaveLength(2);
    });

    it('fetchUserCollect thunk dispatched afterwards carries the semester', async () => {
      const { dispatch, lastDb, thunks } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      axios.get.mockResolvedValue({ data: { courses: [] } });
      thunks()[0][0](vi.fn());
      expect(axios.get).toHaveBeenLastCalledWith('/api/simulation/user/?sem=1151');
    });

    it('keeps the cache entries of other semesters in database_map', async () => {
      window.localStorage.setItem('database_map', JSON.stringify({ 1141: 'http://old/1141' }));
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(JSON.parse(window.localStorage.getItem('database_map'))).toEqual({ 1141: 'http://old/1141', 1151: DB_URL });
    });
  });

  describe('cache hit', () => {
    beforeEach(() => {
      window.localStorage.setItem('database_map', JSON.stringify({ 1151: DB_URL }));
      window.localStorage.setItem('db_cache_1151', JSON.stringify(makeData()));
    });

    it('serves from localStorage without downloading again', async () => {
      const { dispatch, lastDb, thunks } = setup();
      routeGet({ '/api/simulation/all/': apiRoute() });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));

      expect(axios.get).toHaveBeenCalledTimes(1); // only the index request
      expect(Object.keys(lastDb().courses)).toEqual(courses.map((r) => r[0]));
      expect(lastDb().category.every((c) => typeof c[0] === 'number')).toBe(true);
      expect(thunks()).toHaveLength(1);
    });

    it('does not rewrite the cache on a hit', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute() });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(setItem).not.toHaveBeenCalled();
    });
  });

  describe('stale cache', () => {
    it('downloads again when the cached url differs, then replaces cache and map', async () => {
      window.localStorage.setItem('database_map', JSON.stringify({ 1151: 'http://course.test/OLD.json' }));
      window.localStorage.setItem('db_cache_1151', JSON.stringify({ category: [], courses: [], category_map: {} }));
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));

      expect(axios.get).toHaveBeenCalledWith(DB_URL, { withCredentials: false });
      expect(Object.keys(lastDb().courses)).toHaveLength(5);
      expect(JSON.parse(window.localStorage.getItem('database_map'))[1151]).toBe(DB_URL);
      expect(JSON.parse(window.localStorage.getItem('db_cache_1151')).courses).toHaveLength(5);
    });
  });

  describe('corrupt cache', () => {
    it('falls back to downloading when the cached JSON is invalid', async () => {
      window.localStorage.setItem('database_map', JSON.stringify({ 1151: DB_URL }));
      window.localStorage.setItem('db_cache_1151', '{not json');
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(axios.get).toHaveBeenCalledWith(DB_URL, { withCredentials: false });
      expect(JSON.parse(window.localStorage.getItem('db_cache_1151')).courses).toHaveLength(5);
    });

    it('falls back to downloading when the map points to a missing cache entry', async () => {
      window.localStorage.setItem('database_map', JSON.stringify({ 1151: DB_URL }));
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(axios.get).toHaveBeenCalledWith(DB_URL, { withCredentials: false });
    });

    it('falls back to downloading when the cached JSON lacks the expected fields', async () => {
      window.localStorage.setItem('database_map', JSON.stringify({ 1151: DB_URL }));
      window.localStorage.setItem('db_cache_1151', '{}');
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(axios.get).toHaveBeenCalledWith(DB_URL, { withCredentials: false });
    });

    it('treats a corrupt database_map as empty', async () => {
      window.localStorage.setItem('database_map', '<<<');
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(JSON.parse(window.localStorage.getItem('database_map'))).toEqual({ 1151: DB_URL });
    });
  });

  describe('localStorage disabled', () => {
    it('still downloads and stores in redux, but never touches storage', async () => {
      vi.spyOn(window, 'localStorage', 'get').mockReturnValue(undefined);
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const getItem = vi.spyOn(Storage.prototype, 'getItem');
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(Object.keys(lastDb().courses)).toHaveLength(5);
      expect(setItem).not.toHaveBeenCalled();
      expect(getItem).not.toHaveBeenCalled();
    });
  });

  describe('quota handling', () => {
    it('evicts oversized db_cache_* entries (oldest key first) and retries on QuotaExceededError', async () => {
      // > 7 MiB when counted as UTF-16 (2 bytes per char)
      window.localStorage.setItem('db_cache_1100', 'x'.repeat(4_000_000));
      window.localStorage.setItem('db_cache_1101', 'y'.repeat(100));
      window.localStorage.setItem('unrelated', 'keep');
      const original = Storage.prototype.setItem;
      let threw = false;
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (k, v) {
        if (!threw) {
          threw = true;
          throw new DOMException('full', 'QuotaExceededError');
        }
        return original.call(this, k, v);
      });
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));

      expect(window.localStorage.getItem('db_cache_1100')).toBeNull();
      expect(window.localStorage.getItem('db_cache_1101')).toBe('y'.repeat(100));
      expect(window.localStorage.getItem('unrelated')).toBe('keep');
      expect(JSON.parse(window.localStorage.getItem('database_map'))).toEqual({ 1151: DB_URL });
      expect(window.localStorage.getItem('db_cache_1151')).not.toBeNull();
    });

    it('does not evict anything while usage is under the limit, and just retries', async () => {
      window.localStorage.setItem('db_cache_1100', 'x'.repeat(1000));
      const original = Storage.prototype.setItem;
      let threw = false;
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (k, v) {
        if (!threw) {
          threw = true;
          throw new DOMException('full', 'QuotaExceededError');
        }
        return original.call(this, k, v);
      });
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.SUCCESS));
      expect(window.localStorage.getItem('db_cache_1100')).toBe('x'.repeat(1000));
    });

    it('other storage errors surface as a failed database fetch', async () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('boom');
      });
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: { data: makeData() } });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.FAIL));
    });
  });

  describe('failures', () => {
    it('index request failure -> FAIL', async () => {
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': () => Promise.reject(new Error('net')) });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.FAIL));
      expect(lastDb()).toEqual({ status: FETCH_STATUS.FAIL });
    });

    it('data download failure -> FAIL, and no cache is written for the data', async () => {
      const { dispatch, lastDb } = setup();
      routeGet({ '/api/simulation/all/': apiRoute(), [DB_URL]: () => Promise.reject(new Error('404')) });
      fetchDatabase('1151')(dispatch);
      await vi.waitFor(() => expect(lastDb().status).toBe(FETCH_STATUS.FAIL));
      expect(window.localStorage.getItem('db_cache_1151')).toBeNull();
      // NOTE: database_map is already updated before the download, so the next load finds a map
      // entry without a cache entry and re-downloads (covered by the "missing cache entry" test).
      expect(JSON.parse(window.localStorage.getItem('database_map'))).toEqual({ 1151: DB_URL });
    });
  });
});

describe('settings persistence', () => {
  const state = () => ({ courseSim: { settings: { showA: true, showB: false } } });
  const getState = () => state();

  it('loadSavedSettings does nothing without saved settings', () => {
    const dispatch = vi.fn();
    loadSavedSettings()(dispatch, getState);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('loadSavedSettings merges saved values over defaults (known keys only) and writes back', () => {
    window.localStorage.setItem('course_setting', JSON.stringify({ showB: true, unknown: 1 }));
    const dispatch = vi.fn();
    loadSavedSettings()(dispatch, getState);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: 'COURSE_SIM/SETTINGS/STORE',
      payload: { showA: true, showB: true },
    }));
    expect(JSON.parse(window.localStorage.getItem('course_setting'))).toEqual({ showA: true, showB: true });
  });

  it('loadSavedSettings resets corrupt storage to {} and still dispatches the defaults', () => {
    window.localStorage.setItem('course_setting', '%%%');
    const dispatch = vi.fn();
    loadSavedSettings()(dispatch, getState);
    expect(window.localStorage.getItem('course_setting')).toBe('{}');
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ payload: { showA: true, showB: false } }));
  });

  it('loadSavedSettings mutates the defaults object held in the store state', () => {
    // NOTE: `defaults` is the live state object, saved values are written into it directly.
    window.localStorage.setItem('course_setting', JSON.stringify({ showB: true }));
    const live = { courseSim: { settings: { showA: true, showB: false } } };
    loadSavedSettings()(vi.fn(), () => live);
    expect(live.courseSim.settings.showB).toBe(true);
  });

  it('loadSavedSettings is a no-op when localStorage is disabled', () => {
    window.localStorage.setItem('course_setting', JSON.stringify({ showB: true }));
    vi.spyOn(window, 'localStorage', 'get').mockReturnValue(undefined);
    const dispatch = vi.fn();
    loadSavedSettings()(dispatch, getState);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('updateSetting dispatches and persists the key', () => {
    const dispatch = vi.fn();
    updateSetting('showA', false)(dispatch);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'COURSE_SIM/SETTINGS/STORE', payload: { showA: false } }));
    expect(JSON.parse(window.localStorage.getItem('course_setting'))).toEqual({ showA: false });
    updateSetting('showB', 3)(dispatch);
    expect(JSON.parse(window.localStorage.getItem('course_setting'))).toEqual({ showA: false, showB: 3 });
  });

  it('updateSetting recovers from corrupt storage by resetting to {}', () => {
    window.localStorage.setItem('course_setting', 'garbage');
    updateSetting('showA', true)(vi.fn());
    // NOTE: the new value is dropped together with the corrupt blob.
    expect(window.localStorage.getItem('course_setting')).toBe('{}');
  });

  it('updateSetting still dispatches when localStorage is disabled', () => {
    vi.spyOn(window, 'localStorage', 'get').mockReturnValue(undefined);
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const dispatch = vi.fn();
    updateSetting('showA', true)(dispatch);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(setItem).not.toHaveBeenCalled();
  });
});

describe('API thunks', () => {
  it('fetchUserInfo stores the user on success', async () => {
    axios.get.mockResolvedValue({ data: { username: '0716000', is_anonymous: false } });
    const dispatch = vi.fn();
    fetchUserInfo()(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(2));
    expect(axios.get).toHaveBeenCalledWith('/api/accounts/me/');
    expect(dispatch.mock.calls[0][0].payload).toEqual({ status: FETCH_STATUS.FETCHING });
    expect(dispatch.mock.calls[1][0].payload).toEqual({ username: '0716000', is_anonymous: false, status: FETCH_STATUS.SUCCESS });
  });

  it('fetchUserInfo marks the user anonymous on failure', async () => {
    axios.get.mockRejectedValue(new Error('403'));
    const dispatch = vi.fn();
    fetchUserInfo()(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(2));
    expect(dispatch.mock.calls[1][0].payload).toEqual({ is_anonymous: true, status: FETCH_STATUS.FAIL });
  });

  it('fetchUserCollect splits collected and visible course ids', async () => {
    axios.get.mockResolvedValue({
      data: { courses: [{ course_id: 'a', visible: true }, { course_id: 'b', visible: false }] },
    });
    const dispatch = vi.fn();
    fetchUserCollect()(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(3));
    expect(axios.get).toHaveBeenCalledWith('/api/simulation/user/');
    expect(dispatch.mock.calls[0][0]).toMatchObject({ type: 'COURSE_SIM/COLLECT/COURSE_IDS/STORE', payload: ['a', 'b'] });
    expect(dispatch.mock.calls[1][0]).toMatchObject({ type: 'COURSE_SIM/TIMETABLE/COURSE_IDS/STORE', payload: ['a'] });
    // custom courses are merged in afterwards (fetchCustomCourses thunk)
    expect(typeof dispatch.mock.calls[2][0]).toBe('function');
  });

  it('addCollectCourse posts then adds to collection and timetable', async () => {
    axios.post.mockResolvedValue({});
    const dispatch = vi.fn();
    addCollectCourse('1151_1', true)(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(2));
    expect(axios.post).toHaveBeenCalledWith('/api/simulation/user/', { course_id: '1151_1', visible: true });
    expect(dispatch.mock.calls.map((c) => c[0].type)).toEqual([
      'COURSE_SIM/COLLECT/COURSE_IDS/ADD',
      'COURSE_SIM/TIMETABLE/COURSE_IDS/ADD',
    ]);
  });

  it('addCollectCourse does not touch the store when the request fails', async () => {
    axios.post.mockRejectedValue(new Error('500'));
    const dispatch = vi.fn();
    addCollectCourse('1151_1', true)(dispatch);
    await vi.waitFor(() => expect(console.log).toHaveBeenCalled());
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('removeCollectCourse deletes with a body and removes from both lists', async () => {
    axios.delete.mockResolvedValue({});
    const dispatch = vi.fn();
    removeCollectCourse('1151_1')(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(2));
    expect(axios.delete).toHaveBeenCalledWith('/api/simulation/user/', { data: { course_id: '1151_1' } });
    expect(dispatch.mock.calls.map((c) => c[0].type)).toEqual([
      'COURSE_SIM/COLLECT/COURSE_IDS/REMOVE',
      'COURSE_SIM/TIMETABLE/COURSE_IDS/REMOVE',
    ]);
  });

  it('toggleCollectCourseVisible adds or removes from the timetable only', async () => {
    axios.post.mockResolvedValue({});
    const dispatch = vi.fn();
    toggleCollectCourseVisible('c', true)(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    toggleCollectCourseVisible('c', false)(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(2));
    expect(dispatch.mock.calls.map((c) => c[0].type)).toEqual([
      'COURSE_SIM/TIMETABLE/COURSE_IDS/ADD',
      'COURSE_SIM/TIMETABLE/COURSE_IDS/REMOVE',
    ]);
  });

  it('clearAllUserCourse uses POST (with sem) and empties both lists', async () => {
    axios.post.mockResolvedValue({});
    const dispatch = vi.fn();
    clearAllUserCourse('1151')(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(2));
    expect(axios.post).toHaveBeenCalledWith('/api/simulation/user/clear/?sem=1151');
    expect(dispatch.mock.calls.map((c) => c[0].payload)).toEqual([[], []]);
  });

  it('setNickname posts and stores the nickname', async () => {
    axios.post.mockResolvedValue({});
    const dispatch = vi.fn();
    setNickname('小明')(dispatch);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    expect(axios.post).toHaveBeenCalledWith('/api/accounts/setnickname/', { nickname: '小明' });
    expect(dispatch.mock.calls[0][0]).toMatchObject({ type: 'USER/STORE', payload: { nickname: '小明' } });
  });
});

describe('searchTimeCourses', () => {
  const mk = (cos_id, cos_time) => ({ cos_id, cos_time });
  const database = {
    courses: { a: mk('a', '1CD-M101'), b: mk('b', '2EF-M101'), c: mk('c', '1CD-M102') },
    category: [[192, 'all', 'a'], [5, 'all', 'b'], [192, 'all', 'c']],
    categoryMap: { 通識: { 所有通識: 192 } },
  };
  const run = (time, commonOnly) => {
    const dispatch = vi.fn();
    const getState = () => ({ courseSim: { database } });
    searchTimeCourses(time, commonOnly)(dispatch, getState);
    // setSearchCourseList is a thunk dispatched into dispatch; run it
    const thunk = dispatch.mock.calls[0][0];
    const inner = vi.fn();
    thunk(inner);
    return inner.mock.calls[0][0];
  };

  it('finds courses that occupy the slot', () => {
    const action = run([1, 'C'], false);
    expect(action.type).toBe('COURSE_SIM/QUERY/STORE');
    expect(action.payload.courseSearchList.map((c) => c.cos_id)).toEqual(['a', 'c']);
  });

  it('restricts to 通識 courses when commonOnly', () => {
    const action = run([1, 'C'], true);
    expect(action.payload.courseSearchList.map((c) => c.cos_id)).toEqual(['a', 'c']);
    const none = run([2, 'E'], true);
    expect(none.payload.courseSearchList).toEqual([]);
  });

  it('matches day and period exactly', () => {
    expect(run([1, 'E'], false).payload.courseSearchList).toEqual([]);
    expect(run([2, 'E'], false).payload.courseSearchList.map((c) => c.cos_id)).toEqual(['b']);
  });
});

describe('canHover', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  // canHover is evaluated once when the module loads, so re-import it per environment
  const loadCanHover = async () => (await import('./index')).canHover;

  it('is false when matchMedia is missing (jsdom)', async () => {
    vi.resetModules();
    vi.stubGlobal('matchMedia', undefined);
    expect(await loadCanHover()).toBe(false);
  });

  it('follows the (hover: hover) media query', async () => {
    for (const matches of [true, false]) {
      vi.resetModules();
      const matchMedia = vi.fn(() => ({ matches }));
      vi.stubGlobal('matchMedia', matchMedia);
      expect(await loadCanHover()).toBe(matches);
      expect(matchMedia).toHaveBeenCalledWith('(hover: hover)');
    }
  });
});
