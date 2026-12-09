import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import * as serviceWorker from './serviceWorker';
import axios from 'axios'
import { isDev, url_base } from './Util/dev';

axios.defaults.baseURL = url_base
axios.defaults.xsrfCookieName = 'csrftoken'
axios.defaults.xsrfHeaderName = 'X-XSRF-TOKEN'
if (isDev) {
  axios.defaults.withCredentials = true
}

ReactDOM.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
  document.getElementById('root')
);

// Existing users may still have the CRA-era service worker registered: keep unregistering it.
serviceWorker.unregister();
