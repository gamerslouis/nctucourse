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
  }
};
