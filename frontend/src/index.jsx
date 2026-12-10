import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import * as serviceWorker from './serviceWorker';
import { configureAxios } from './Util/axiosSetup';

configureAxios();

// React.StrictMode is intentionally not used for now: with React 18 its dev-only double effect
// invocation detaches MUI v4 makeStyles/withStyles *dynamic* (prop-based) sheets, leaving the
// timetable export preview unstyled (production is unaffected), and it double-fires the
// mount-time snackbars. Re-enable it once the app is on MUI v5.
createRoot(document.getElementById('root')).render(<App />);

// Existing users may still have the CRA-era service worker registered: keep unregistering it.
serviceWorker.unregister();
