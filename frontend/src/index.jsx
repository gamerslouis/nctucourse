import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import * as serviceWorker from './serviceWorker';
import { configureAxios } from './Util/axiosSetup';

configureAxios();

ReactDOM.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
  document.getElementById('root')
);

// Existing users may still have the CRA-era service worker registered: keep unregistering it.
serviceWorker.unregister();
