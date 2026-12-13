import axios from 'axios';
import { legacy_createStore as createStore, applyMiddleware } from 'redux';
import { thunk } from 'redux-thunk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Reducers from '../Reducers';
import {
  actions,
  clearAllUserCourse,
  customCourseToCourse,
  fetchCustomCourses,
  fetchUserCollect,
  removeCustomCourse,
  searchTimeCourses,
} from './index';

vi.mock('axios');

const row = (over = {}) => ({
  id: 7, name: '清大 演算法', teacher: 'T', time: '3EF,4G', room: '資電館', credit: 3,
  color: '#ff7675', visible: true, ...over,
});
const real = { cos_id: '1151_1', cos_cname: '微積分', cos_credit: '3', cos_type: '必修', cos_time: '1AB', teacher: 'x', brief_code: '', meta: {} };

const makeStore = () => {
  const store = createStore(Reducers, applyMiddleware(thunk));
  store.dispatch(actions.courseSim.database.store({ courses: { [real.cos_id]: real } }));
  store.dispatch(actions.courseSim.collect.courseIds.store([real.cos_id]));
  store.dispatch(actions.courseSim.timetable.courseIds.store([real.cos_id]));
  return store;
};
const sim = (store) => store.getState().courseSim;

describe('custom course actions', () => {
  beforeEach(() => { vi.resetAllMocks(); vi.spyOn(console, 'log').mockImplementation(() => {}); });
  afterEach(() => vi.restoreAllMocks());

  it('customCourseToCourse looks like a crawled course, with the room on every time segment', () => {
    expect(customCourseToCourse(row())).toMatchObject({
      cos_id: 'custom_7', cos_cname: '清大 演算法', cos_credit: '3', cos_type: '自訂', teacher: 'T',
      cos_time: '3EF-資電館,4G-資電館', color: '#ff7675', custom: row(),
    });
    expect(customCourseToCourse(row({ time: '', room: 'r' })).cos_time).toBe('');
    expect(customCourseToCourse(row({ room: '' })).cos_time).toBe('3EF,4G');
  });

  it('fetchCustomCourses merges them next to the real courses and shows the visible ones in the timetable', async () => {
    axios.get.mockResolvedValue({ data: { courses: [row(), row({ id: 8, visible: false })] } });
    const store = makeStore();
    await store.dispatch(fetchCustomCourses('1151'));
    expect(axios.get).toHaveBeenCalledWith('/api/simulation/custom/?sem=1151');
    expect(Object.keys(sim(store).database.courses).sort()).toEqual(['1151_1', 'custom_7', 'custom_8']);
    expect([...sim(store).collect.courseIds].sort()).toEqual(['1151_1', 'custom_7', 'custom_8']);
    expect([...sim(store).timetable.courseIds].sort()).toEqual(['1151_1', 'custom_7']);
  });

  it('fetchUserCollect keeps the custom courses it fetches afterwards', async () => {
    axios.get.mockImplementation((url) => Promise.resolve(url.startsWith('/api/simulation/custom/')
      ? { data: { courses: [row()] } }
      : { data: { courses: [{ course_id: '1151_1', visible: true }] } }));
    const store = makeStore();
    await store.dispatch(fetchUserCollect('1151'));
    expect([...sim(store).collect.courseIds].sort()).toEqual(['1151_1', 'custom_7']);
    expect([...sim(store).timetable.courseIds].sort()).toEqual(['1151_1', 'custom_7']);
  });

  it('removeCustomCourse deletes with an empty JSON body and drops the course everywhere', async () => {
    axios.get.mockResolvedValue({ data: { courses: [row()] } });
    axios.delete.mockResolvedValue({});
    const store = makeStore();
    await store.dispatch(fetchCustomCourses('1151'));
    await store.dispatch(removeCustomCourse(7));
    expect(axios.delete).toHaveBeenCalledWith('/api/simulation/custom/7/', { data: {} });
    expect(Object.keys(sim(store).database.courses)).toEqual(['1151_1']);
    expect([...sim(store).collect.courseIds]).toEqual(['1151_1']);
    expect([...sim(store).timetable.courseIds]).toEqual(['1151_1']);
  });

  it('clearAllUserCourse also drops the custom courses (the backend clears them too)', async () => {
    axios.get.mockResolvedValue({ data: { courses: [row()] } });
    axios.post.mockResolvedValue({});
    const store = makeStore();
    await store.dispatch(fetchCustomCourses('1151'));
    await store.dispatch(clearAllUserCourse('1151'));
    expect(axios.post).toHaveBeenCalledWith('/api/simulation/user/clear/?sem=1151');
    expect(Object.keys(sim(store).database.courses)).toEqual(['1151_1']);
    expect(sim(store).collect.courseIds.size).toBe(0);
    expect(sim(store).timetable.courseIds.size).toBe(0);
  });

  it('searchTimeCourses never offers custom courses', async () => {
    axios.get.mockResolvedValue({ data: { courses: [row({ time: '1AB' })] } });
    const store = makeStore();
    await store.dispatch(fetchCustomCourses('1151'));
    store.dispatch(searchTimeCourses([1, 'A']));
    const ids = sim(store).query.courseSearchList.map((c) => c.cos_id);
    expect(ids).toContain('1151_1');
    expect(ids).not.toContain('custom_7');
  });
});
