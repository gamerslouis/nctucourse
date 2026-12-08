// Shared env-driven configuration (plain ESM so both node scripts and the TS config can import it).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const e2eRoot = path.resolve(here, '..');
export const repoRoot = path.resolve(e2eRoot, '..');

const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

const portOf = (url) => Number(new URL(url).port || (url.startsWith('https') ? 443 : 80));

export const baseURL =
  process.env.E2E_BASE_URL || `http://127.0.0.1:${num(process.env.E2E_FRONTEND_PORT, 3000)}`;
export const apiURL =
  process.env.E2E_API_URL || `http://127.0.0.1:${num(process.env.E2E_API_PORT, 8000)}`;
export const anonApiURL =
  process.env.E2E_ANON_API_URL || `http://127.0.0.1:${num(process.env.E2E_ANON_API_PORT, 8001)}`;
export const courseURL =
  process.env.E2E_COURSE_URL || `http://127.0.0.1:${num(process.env.E2E_COURSE_PORT, 5000)}`;
export const frontendPort = portOf(baseURL);
export const apiPort = portOf(apiURL);
export const anonApiPort = portOf(anonApiURL);
export const coursePort = portOf(courseURL);

export const semester = process.env.E2E_SEMESTER || '1151';

export const backendDir = process.env.E2E_BACKEND_DIR || path.join(repoRoot, 'backend');
export const frontendDir = process.env.E2E_FRONTEND_DIR || path.join(repoRoot, 'frontend');
export const courseDataDir =
  process.env.E2E_COURSE_DATA_DIR || path.join(e2eRoot, 'fixtures', 'course-data');
export const resultFile =
  process.env.E2E_RESULT_FILE || path.join(courseDataDir, `result-${semester}.json`);

// Commands. Anything here can be replaced wholesale from the environment.
export const frontendCmd = process.env.E2E_FRONTEND_CMD || 'yarn start';
// Prefix used to run manage.py (migrate/shell/updatesem).
export const pythonCmd = process.env.E2E_PYTHON_CMD || 'uv run python';
// Full command for the Django dev server; {port} is substituted.
export const backendCmd =
  process.env.E2E_BACKEND_CMD || `${pythonCmd} manage.py runserver --noreload 127.0.0.1:{port}`;

export const dbPath =
  process.env.E2E_DB_PATH || path.join(process.env.TMPDIR || '/tmp', `nctucourse-e2e-${apiPort}.sqlite3`);

export const reuseServers = process.env.E2E_REUSE_SERVERS === '1';

// Environment given to the frontend dev server command.
// CRA 3 (webpack 4) needs the legacy OpenSSL provider on Node >= 17 and CI=true so the dev
// server does not exit when stdin is closed. Both are harmless for other toolchains.
const nodeMajor = Number(process.versions.node.split('.')[0]);
export const frontendEnv = {
  BROWSER: 'none',
  CI: 'true',
  HOST: new URL(baseURL).hostname,
  PORT: String(frontendPort),
  NODE_OPTIONS: [process.env.NODE_OPTIONS, nodeMajor >= 17 ? '--openssl-legacy-provider' : '']
    .filter(Boolean).join(' '),
  // Where the app finds the API. CRA reads REACT_APP_HOST; Vite-style setups may read
  // VITE_API_URL / VITE_API_HOST (or whatever E2E_FRONTEND_CMD's toolchain expects).
  REACT_APP_HOST: apiURL,
  VITE_API_URL: apiURL,
  VITE_API_HOST: apiURL,
};
