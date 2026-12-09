import React from 'react';
import axios from 'axios';
import useAxios, { clearCache } from 'axios-hooks';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { configureAxios } from './axiosSetup';
import { useFakeXhr } from '../test/fakeXhr';

// axios-hooks uses the global axios instance, i.e. the defaults set by configureAxios().
const FakeXHR = useFakeXhr();

const Probe = ({ url }) => {
  const [{ data, loading, error }] = useAxios(url);
  if (loading) return <p>loading</p>;
  if (error) return <p>error {error.response?.status}</p>;
  return <p>data {data.data}</p>;
};

describe('axios-hooks with the app axios defaults', () => {
  const defaults = { ...axios.defaults };
  beforeEach(() => {
    clearCache();
    document.cookie = 'csrftoken=tok; path=/';
    configureAxios(axios, { baseURL: '', dev: false });
  });
  afterEach(() => {
    Object.assign(axios.defaults, defaults);
    delete axios.defaults.withXSRFToken;
    document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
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
