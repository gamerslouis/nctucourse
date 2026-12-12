import { afterEach, beforeEach, vi } from 'vitest';

// Minimal XMLHttpRequest stand-in. axios' XHR adapter (the one used in the browser) does the
// XSRF cookie->header handling itself, so tests stub XHR rather than axios' adapter.
export class FakeXHR {
  static sent = [];
  static status = 200;
  static body = '{}';

  constructor() {
    this.headers = {};
    this.upload = {};
    this.onloadend = null; // axios checks `'onloadend' in request`
    this.readyState = 4;
  }
  open(method, url) { this.method = method; this.url = url; }
  setRequestHeader(k, v) { this.headers[k.toLowerCase()] = v; }
  getAllResponseHeaders() { return 'content-type: application/json\r\n'; }
  abort() {}
  send(body) {
    this.body = body;
    this.status = FakeXHR.status;
    this.responseText = this.response = FakeXHR.body;
    FakeXHR.sent.push(this);
    queueMicrotask(() => this.onloadend?.());
  }
}

// Installs FakeXHR for each test (call at describe/file level) and resets its canned response.
export const installFakeXhr = () => {
  beforeEach(() => {
    FakeXHR.sent = [];
    FakeXHR.status = 200;
    FakeXHR.body = '{}';
    vi.stubGlobal('XMLHttpRequest', FakeXHR);
  });
  afterEach(() => vi.unstubAllGlobals());
  return FakeXHR;
};

export const setCsrfCookie = (value) => { document.cookie = `csrftoken=${value}; path=/`; };
export const clearCsrfCookie = () => { document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'; };
