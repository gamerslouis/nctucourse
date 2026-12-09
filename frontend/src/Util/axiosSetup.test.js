import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureAxios } from './axiosSetup';
import { useFakeXhr } from '../test/fakeXhr';

// HTTP contract with the Django backend, pinned without network. The XSRF cookie->header logic
// lives inside axios' XHR adapter (the production adapter), so we stub XMLHttpRequest (src/test/fakeXhr.js).
// Production config: same-origin (baseURL ''), no withCredentials.
const FakeXHR = useFakeXhr();

const makeClient = (opts) => {
  const instance = axios.create();
  configureAxios(instance, opts);
  const requests = FakeXHR.sent;
  return { instance, requests };
};

const header = (xhr, name) => xhr.headers[name.toLowerCase()];
const clearCookie = () => { document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'; };

describe('axios HTTP contract (production config)', () => {
  beforeEach(() => { document.cookie = 'csrftoken=tok123; path=/'; });
  afterEach(clearCookie);

  it('sends the CSRF cookie value as X-XSRF-TOKEN on same-origin POST/DELETE', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.post('/api/simulation/user/', { course_id: '1151_1234', visible: true });
    await instance.delete('/api/simulation/user/', { data: { course_id: '1151_1234' } });
    expect(requests).toHaveLength(2);
    for (const r of requests) expect(header(r, 'X-XSRF-TOKEN')).toBe('tok123');
  });

  it('also works through the async Cookie Store API used by Chromium', async () => {
    const get = async (name) => (name === 'csrftoken' ? { value: 'storetok' } : undefined);
    vi.stubGlobal('cookieStore', { get });
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.post('/api/accounts/setnickname/', { nickname: 'x' });
    expect(header(requests[0], 'X-XSRF-TOKEN')).toBe('storetok');
  });

  it('sends the XSRF header on GET as well (same-origin)', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.get('/api/accounts/me/');
    expect(header(requests[0], 'X-XSRF-TOKEN')).toBe('tok123');
  });

  it('sends no XSRF header when the cookie is absent', async () => {
    clearCookie();
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.post('/api/accounts/setnickname/', { nickname: 'x' });
    expect(header(requests[0], 'X-XSRF-TOKEN')).toBeFalsy();
  });

  it('does not set withCredentials in production', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.get('/api/accounts/me/');
    expect(requests[0].withCredentials).toBeFalsy();
  });

  it('posts JSON objects with an application/json content type', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.post('/api/accounts/setnickname/', { nickname: 'abc' });
    const [r] = requests;
    expect(header(r, 'Content-Type')).toMatch(/^application\/json/);
    expect(JSON.parse(r.body)).toEqual({ nickname: 'abc' });
  });

  it('posts the courses_history payload as a JSON object wrapping a JSON string', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    const upload = [{ course_id: 'a' }];
    await instance.post('/api/accounts/courses_history/', { data: JSON.stringify(upload) });
    const body = JSON.parse(requests[0].body);
    expect(JSON.parse(body.data)).toEqual(upload);
  });

  it('sends DELETE bodies as JSON', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.delete('/api/simulation/user/', { data: { course_id: 'c1' } });
    expect(header(requests[0], 'Content-Type')).toMatch(/^application\/json/);
    expect(JSON.parse(requests[0].body)).toEqual({ course_id: 'c1' });
  });

  it('sends a body-less POST without a body', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.post('/api/accounts/sim_data');
    expect(requests[0].body ?? null).toBeNull();
  });

  it('keeps the query string of hand-built URLs and relative baseURL', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.get('/api/simulation/all/?sem=1151');
    expect(requests[0].url).toBe('/api/simulation/all/?sem=1151');
  });

  it('the course-DB fetch is sent without credentials and without the XSRF header', async () => {
    const { instance, requests } = makeClient({ baseURL: '', dev: false });
    await instance.get('https://course.example.com/1151/all.json', { withCredentials: false });
    const [r] = requests;
    expect(r.withCredentials).toBe(false);
    expect(header(r, 'X-XSRF-TOKEN')).toBeFalsy();
  });

  it('exposes the server response on error.response', async () => {
    const instance = axios.create();
    instance.defaults.adapter = async (config) => {
      const err = new axios.AxiosError('bad', 'ERR_BAD_REQUEST', config, {}, {
        status: 403, data: { detail: 'nope' }, headers: {}, config,
      });
      throw err;
    };
    const e = await instance.get('/x').catch((x) => x);
    expect(e.response.status).toBe(403);
    expect(e.response.data).toEqual({ detail: 'nope' });
  });
});

describe('axios dev config', () => {
  it('uses the configured base URL and sends credentials', async () => {
    const { instance, requests } = makeClient({ baseURL: 'http://127.0.0.1:8000', dev: true });
    await instance.get('/api/accounts/me/');
    expect(requests[0].url).toBe('http://127.0.0.1:8000/api/accounts/me/');
    expect(requests[0].withCredentials).toBe(true);
  });

  it('sends the XSRF header cross-origin when credentials are sent (as axios 0.21 did)', async () => {
    document.cookie = 'csrftoken=devtok; path=/';
    const { instance, requests } = makeClient({ baseURL: 'http://127.0.0.1:8000', dev: true });
    await instance.post('/api/simulation/user/', { course_id: 'c' });
    await instance.get('http://course.test/all.json', { withCredentials: false });
    clearCookie();
    expect(header(requests[0], 'X-XSRF-TOKEN')).toBe('devtok');
    expect(header(requests[1], 'X-XSRF-TOKEN')).toBeFalsy();
  });

  it('can still turn credentials off per request (course DB)', async () => {
    const { instance, requests } = makeClient({ baseURL: 'http://127.0.0.1:8000', dev: true });
    await instance.get('http://course.test/all.json', { withCredentials: false });
    expect(requests[0].withCredentials).toBe(false);
  });
});
