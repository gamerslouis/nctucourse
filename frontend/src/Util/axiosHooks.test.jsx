import React from 'react';
import axios from 'axios';
import useAxios from 'axios-hooks';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureAxios } from './axiosSetup';

// axios-hooks uses the global axios instance, i.e. the defaults set by configureAxios().
class FakeXHR {
  static sent = [];
  static status = 200;
  static body = '{}';
  constructor() { this.headers = {}; this.upload = {}; this.onloadend = null; this.readyState = 4; }
  open(method, url) { this.method = method; this.url = url; }
  setRequestHeader(k, v) { this.headers[k.toLowerCase()] = v; }
  getAllResponseHeaders() { return 'content-type: application/json\r\n'; }
  abort() {}
  send() {
    this.status = FakeXHR.status;
    this.responseText = this.response = FakeXHR.body;
    FakeXHR.sent.push(this);
    queueMicrotask(() => this.onloadend?.());
  }
}

const Probe = ({ url }) => {
  const [{ data, loading, error }] = useAxios(url);
  if (loading) return <p>loading</p>;
  if (error) return <p>error {error.response?.status}</p>;
  return <p>data {data.data}</p>;
};

describe('axios-hooks with the app axios defaults', () => {
  const defaults = { ...axios.defaults };
  beforeEach(() => {
    FakeXHR.sent = [];
    FakeXHR.status = 200;
    vi.stubGlobal('XMLHttpRequest', FakeXHR);
    document.cookie = 'csrftoken=tok; path=/';
    configureAxios(axios, { baseURL: '', dev: false });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.assign(axios.defaults, defaults);
  });

  it('returns data and sends the XSRF header', async () => {
    FakeXHR.body = JSON.stringify({ data: '[1]' });
    render(<Probe url="/api/accounts/courses_history/?t=1" />);
    expect(await screen.findByText('data [1]')).toBeInTheDocument();
    expect(FakeXHR.sent[0].url).toBe('/api/accounts/courses_history/?t=1');
    expect(FakeXHR.sent[0].headers['x-xsrf-token']).toBe('tok');
  });

  it('reports HTTP errors through error.response', async () => {
    FakeXHR.status = 500;
    FakeXHR.body = '{}';
    render(<Probe url="/api/accounts/courses_history/?t=2" />);
    expect(await screen.findByText('error 500')).toBeInTheDocument();
  });
});
