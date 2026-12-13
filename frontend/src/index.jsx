import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import * as serviceWorker from './serviceWorker';
import { configureAxios } from './Util/axiosSetup';

configureAxios();

createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);

// Existing users may still have the CRA-era service worker registered: keep unregistering it.
serviceWorker.unregister();
