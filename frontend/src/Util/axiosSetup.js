import axios from 'axios';
import { isDev, url_base } from './dev';

// Global axios defaults used by every request in the app (including axios-hooks).
export const configureAxios = (instance = axios, { baseURL = url_base, dev = isDev } = {}) => {
  instance.defaults.baseURL = baseURL;
  // Django's CSRF cookie / header names (CSRF_HEADER_NAME in backend settings).
  instance.defaults.xsrfCookieName = 'csrftoken';
  instance.defaults.xsrfHeaderName = 'X-XSRF-TOKEN';
  if (dev) {
    instance.defaults.withCredentials = true;
    // axios 0.21 attached the XSRF header whenever credentials were sent (even cross-origin, as in dev
    // with the API on another port); axios >= 1.6 needs this opt-in. Requests that disable
    // credentials (the course-DB fetch) still get no token.
    instance.defaults.withXSRFToken = (config) => !!config.withCredentials;
  }
};
