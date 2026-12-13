// Starts a Django dev server for the e2e suite.
//   E2E_ROLE=main      (default) fresh SQLite DB -> migrate -> seed user -> updatesem -> runserver,
//                      every request auto-logged-in as the e2e user (TestAccountLoginMiddleware).
//   E2E_ROLE=anonymous reuses the DB prepared by `main` and runs with TEST_AUTH_USER_ID=-1,
//                      so requests are anonymous.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  anonApiPort, apiPort, apiURL, backendCmd, baseURL, backendDir, courseURL, dbEngine, dbPath, e2eRoot, pythonCmd, resultFile, semester,
} from './env.mjs';

const role = process.env.E2E_ROLE || 'main';
const baseEnv = {
  ...process.env,
  DJANGO_SETTINGS_MODULE: 'nctucourse.settings.e2e',
  E2E_DB_PATH: dbPath,
  E2E_DB_ENGINE: dbEngine,
  E2E_BASE_URL: baseURL,
  E2E_API_URL: apiURL,
  SEMESTER: semester,
  COURSE_FILE_ROOT: courseURL.replace(/\/?$/, '/'),
};

function run(cmd, { input, env = {} } = {}) {
  const r = spawnSync(cmd, {
    cwd: backendDir, shell: true, input, encoding: 'utf8',
    env: { ...baseEnv, ...env },
  });
  if (r.status !== 0) {
    console.error(`[backend] command failed: ${cmd}\n${r.stdout}\n${r.stderr}`);
    process.exit(1);
  }
  return r.stdout;
}

let userPk = process.env.E2E_USER_PK;
if (role === 'main') {
  if (dbEngine === 'mysql') {
    // DROP/CREATE DATABASE happens in mysql-reset.py, which only touches databases named e2e_*.
    run(`${pythonCmd} ${JSON.stringify(path.join(e2eRoot, 'harness', 'mysql-reset.py'))}`);
    console.log(`[backend] fresh MySQL DB ${process.env.DATABASE_NAME}`);
  } else {
    // The DB is deleted on every start. Refuse to do that outside the OS temp dir unless asked to.
    const rel = path.relative(fs.realpathSync(os.tmpdir()), path.resolve(dbPath));
    const inTmp = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
    if (!inTmp && process.env.E2E_DB_RESET !== '1') {
      console.error(`[backend] refusing to delete E2E_DB_PATH=${dbPath}: it is outside ${os.tmpdir()}. ` +
        'Set E2E_DB_RESET=1 if you really want this file (and its -journal/-wal/-shm) recreated.');
      process.exit(1);
    }
    for (const f of [dbPath, `${dbPath}-journal`, `${dbPath}-wal`, `${dbPath}-shm`]) fs.rmSync(f, { force: true });
    console.log(`[backend] fresh DB ${dbPath}`);
  }
  run(`${pythonCmd} manage.py migrate --noinput`);
  const out = run(`${pythonCmd} manage.py shell`, { input: fs.readFileSync(path.join(e2eRoot, 'harness', 'seed.py'), 'utf8') });
  userPk = /E2E_USER_PK=(\d+)/.exec(out)?.[1];
  if (!userPk) { console.error('[backend] could not determine user pk\n' + out); process.exit(1); }
  run(`${pythonCmd} manage.py updatesem ${JSON.stringify(resultFile)}`);
}

if (role === 'anonymous' && dbEngine === 'mysql') {
  // The main backend drops/recreates the MySQL database before serving; Playwright starts both
  // in parallel, so wait for the main one (it only answers once migrate + seed are done).
  const deadline = Date.now() + 300_000;
  for (;;) {
    try { if ((await fetch(`${apiURL}/api/simulation/semesters/`)).ok) break; } catch { /* not up yet */ }
    if (Date.now() > deadline) { console.error(`[backend:anonymous] main backend ${apiURL} did not come up`); process.exit(1); }
    await new Promise((r) => setTimeout(r, 500));
  }
}

const port = role === 'main' ? apiPort : anonApiPort;
const cmd = backendCmd.replace('{port}', String(port));
console.log(`[backend:${role}] ${cmd}`);
const child = spawn(cmd, {
  cwd: backendDir, shell: true, stdio: 'inherit',
  env: { ...baseEnv, TEST_AUTH_USER_ID: role === 'main' ? userPk ?? '1' : '-1' },
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 0));
