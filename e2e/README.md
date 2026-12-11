# nctucourse end-to-end tests (Playwright)

Browser-only tests for the whole app (React frontend + Django backend + course data). They never
import frontend code and only use role/text locators (plus a handful of stable DOM ids/classes
noted in the tests), so the same suite can verify the frontend migration steps (React 16 -> 18,
MUI v4 -> v5, JS -> TS): point it at the dev server (or a build) with `E2E_FRONTEND_CMD`.

## Quick start

Prerequisites: Node >= 20 (CI: 24), pnpm, [uv](https://docs.astral.sh/uv/), and the frontend
dependencies installed (`cd frontend && pnpm install --frozen-lockfile`).

```bash
cd e2e
pnpm install
pnpm exec playwright install chromium     # add --with-deps on a fresh Linux box
pnpm test                                 # starts everything, runs all projects, stops everything
pnpm test --project=desktop tests/gpa.spec.ts   # a subset
pnpm exec playwright show-report
```

`pnpm test` needs ports 3000 (frontend), 8000 (API), 8001 (anonymous API) and 5000 (course data)
free. If any is taken the run stops immediately with a message; nothing is killed. Use the
overrides below to pick other ports.

### Faster iteration: keep the stack running

```bash
pnpm stack                                  # terminal 1: course server, backends, frontend
E2E_REUSE_SERVERS=1 pnpm test               # terminal 2: reuse them (no boot, state still reset per test)
```

## What gets started (see `playwright.config.ts` `webServer` and `harness/`)

| server | default | what |
| --- | --- | --- |
| course-data | :5000 | `harness/course-server.mjs` serves `fixtures/course-data/` (replaces `crawler/simpleserver.py`), CORS for the frontend origin with credentials |
| backend | :8000 | `harness/backend.mjs`: **fresh SQLite DB in `$TMPDIR`** -> `migrate` -> seed user `e2e_user` + a bulletin -> `updatesem` for 1151 -> `runserver`. Settings module `nctucourse.settings.e2e`, `SEMESTER=1151`, `COURSE_FILE_ROOT=http://127.0.0.1:5000/`, `TEST_AUTH_USER_ID=<e2e user>` so every request is logged in |
| backend-anonymous | :8001 | same DB, `TEST_AUTH_USER_ID=-1` => genuinely anonymous. The `anonymous` project reroutes API calls from :8000 to :8001 (`routeToAnonymousApi` in `tests/fixtures.ts`), so no second frontend is needed |
| frontend | :3000 | `E2E_FRONTEND_CMD` (default `pnpm exec vite --host <E2E_BASE_URL host> --port <port> --strictPort`) in `../frontend`, with `VITE_HOST` = API URL |

Why `backend/nctucourse/settings/e2e.py` (+ `e2e_urls.py`) exists - the only non-test source added:
`development.py` hard-codes `backend/db.sqlite3`; the suite needs a throw-away DB, and a
`POST /__e2e__/reset/` endpoint that wipes per-user data (collected courses, GPA history, simulator
data, nickname). Application code and `frontend/src` are untouched.

### Against MySQL / MariaDB (opt-in)

Default is SQLite. To run the suite on MariaDB 10.11:

```bash
export E2E_DB_ENGINE=mysql DATABASE_NAME=e2e_nctucourse DATABASE_USER=<user> DATABASE_PASSWORD=<pw> \
       DATABASE_HOST=127.0.0.1 DATABASE_PORT=<port>
pnpm test
```

`DATABASE_NAME` must start with `e2e_`: on every start `harness/mysql-reset.py` runs
`DROP DATABASE` + `CREATE DATABASE` for it and refuses any other name. The user needs
`SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES` on that database
(granted `ON` the pattern ``e2e\_%``.`*`; this also covers `DROP`/`CREATE` of the database itself). The
`/__e2e__/reset/` endpoint only deletes rows, it never drops anything.

### Isolation

* One shared account => `workers: 1`, no parallelism. Tests are order independent: an auto fixture
  (`resetData` in `tests/fixtures.ts`) calls the reset endpoint before every test and every test gets
  a fresh browser context (empty localStorage). Verified with `--repeat-each`.
* Third-party hosts from `index.html` (Google Fonts, GTM) are blocked in every test: no network
  dependence, and screenshots always use the system fallback font.
* An auto fixture fails any test during which the page threw an uncaught exception.

## Projects

| project | files | notes |
| --- | --- | --- |
| `desktop` | all specs except the two below | Chromium, 1440x900 |
| `anonymous` | `anonymous.spec.ts` | not-logged-in landing, tutorial, redirects |
| `mobile` | `mobile*.spec.ts` | Pixel 7 (touch, 412px): mobile layouts of `/simulation`, `/simulator` |

## Environment variable overrides

| variable | default | meaning |
| --- | --- | --- |
| `E2E_BASE_URL` | `http://127.0.0.1:3000` | frontend origin the tests browse (`E2E_FRONTEND_PORT` shortcut) |
| `E2E_API_URL` / `E2E_API_PORT` | `http://127.0.0.1:8000` | main (logged-in) backend |
| `E2E_ANON_API_URL` / `E2E_ANON_API_PORT` | `http://127.0.0.1:8001` | anonymous backend |
| `E2E_COURSE_URL` / `E2E_COURSE_PORT` | `http://127.0.0.1:5000` | static course data server |
| `E2E_FRONTEND_CMD` | `pnpm exec vite --host ... --port ... --strictPort` | command that serves the frontend on `E2E_BASE_URL` (e.g. a `vite preview`, see below) |
| `E2E_FRONTEND_DIR` | `../frontend` | working dir of that command |
| `E2E_BACKEND_DIR` | `../backend` | Django project |
| `E2E_PYTHON_CMD` | `uv run python` | prefix used to run `manage.py` |
| `E2E_BACKEND_CMD` | `<python> manage.py runserver --noreload 127.0.0.1:{port}` | server command (`{port}` is substituted) |
| `E2E_DB_PATH` | `$TMPDIR/nctucourse-e2e-<apiport>.sqlite3` | recreated on every run; deleted on every start, so paths outside the OS temp dir are refused unless `E2E_DB_RESET=1` |
| `E2E_DB_RESET` | unset | `1` = allow deleting an `E2E_DB_PATH` outside the OS temp dir |
| `DATABASE_NAME` (`e2e_*`), `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_HOST`, `DATABASE_PORT` | - / - / - / `127.0.0.1` / `3306` | MySQL mode only (`E2E_DB_PATH` is ignored there) |
| `E2E_DB_ENGINE` | `sqlite` | `mysql` = run the backends on MySQL/MariaDB instead of SQLite (see "Against MySQL / MariaDB" above) |
| `E2E_SEMESTER` | `1151` | semester used by `SEMESTER` and `updatesem` |
| `E2E_COURSE_DATA_DIR`, `E2E_RESULT_FILE` | `fixtures/course-data`, `.../result-<sem>.json` | course data location |
| `E2E_REUSE_SERVERS` | unset | `1` = do not start servers / do not check ports, reuse what is running |

Example (another port):

```bash
E2E_BASE_URL=http://127.0.0.1:5173 pnpm test
```

### Against the production build

The production bundle talks to its own origin (`/api`, as behind the real reverse proxy), so
`harness/preview.config.mjs` makes `vite preview` proxy `/api` to the e2e backend:

```bash
E2E_FRONTEND_CMD="pnpm build && pnpm exec vite preview --config ../e2e/harness/preview.config.mjs" pnpm test --project=desktop --project=mobile
```

The `anonymous` project reroutes requests for the API origin to a second backend, which does not
apply when the API is same-origin, so it is not meaningful in this mode.

The frontend finds the API through `VITE_HOST` (`frontendEnv` in `harness/env.mjs`).

## Troubleshooting

* *Port(s) already in use* - see above; choose other ports via env.
* The first test run waits for the frontend dev server to start (a few seconds with Vite; the
  timeout is 5 minutes).
