# nctucourse end-to-end tests (Playwright)

Browser-only tests for the whole app (React frontend + Django backend + course data). They never
import frontend code and only use role/text locators (plus a handful of stable DOM ids/classes
noted in the tests), so the same suite can verify the planned migration (CRA -> Vite, yarn -> pnpm,
React 16 -> 18, MUI v4 -> v5, JS -> TS): point it at the new dev server with `E2E_FRONTEND_CMD`.

## Quick start

Prerequisites: Node >= 20 (CI: 24), pnpm, [uv](https://docs.astral.sh/uv/), and the frontend
dependencies installed the *current* way (`cd frontend && yarn install --frozen-lockfile`).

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
| frontend | :3000 | `E2E_FRONTEND_CMD` (default `yarn start`) in `../frontend`, with `PORT`, `HOST`, `BROWSER=none`, `CI=true`, `NODE_OPTIONS=--openssl-legacy-provider` (Node >= 17) and `REACT_APP_HOST`/`VITE_API_URL`/`VITE_API_HOST` = API URL |

Why `backend/nctucourse/settings/e2e.py` (+ `e2e_urls.py`) exists - the only non-test source added:
`development.py` hard-codes `backend/db.sqlite3`; the suite needs a throw-away DB, and a
`POST /__e2e__/reset/` endpoint that wipes per-user data (collected courses, GPA history, simulator
data, nickname). Application code and `frontend/src` are untouched.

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
| `E2E_FRONTEND_CMD` | `yarn start` | command that serves the frontend on `E2E_BASE_URL` (e.g. `pnpm dev`, `pnpm preview`) |
| `E2E_FRONTEND_DIR` | `../frontend` | working dir of that command |
| `E2E_BACKEND_DIR` | `../backend` | Django project |
| `E2E_PYTHON_CMD` | `uv run python` | prefix used to run `manage.py` |
| `E2E_BACKEND_CMD` | `<python> manage.py runserver --noreload 127.0.0.1:{port}` | server command (`{port}` is substituted) |
| `E2E_DB_PATH` | `$TMPDIR/nctucourse-e2e-<apiport>.sqlite3` | recreated on every run; deleted on every start, so paths outside the OS temp dir are refused unless `E2E_DB_RESET=1` |
| `E2E_DB_RESET` | unset | `1` = allow deleting an `E2E_DB_PATH` outside the OS temp dir |
| `E2E_SEMESTER` | `1151` | semester used by `SEMESTER` and `updatesem` |
| `E2E_COURSE_DATA_DIR`, `E2E_RESULT_FILE` | `fixtures/course-data`, `.../result-<sem>.json` | course data location |
| `E2E_REUSE_SERVERS` | unset | `1` = do not start servers / do not check ports, reuse what is running |

Example (Vite build on another port):

```bash
E2E_BASE_URL=http://127.0.0.1:5173 E2E_FRONTEND_CMD="pnpm dev --host 127.0.0.1 --port 5173" \
E2E_FRONTEND_DIR=../frontend pnpm test
```

If the migrated frontend reads its API origin from another variable, add it to `frontendEnv` in
`harness/env.mjs` (or export it before running; the environment is inherited).

## Visual regression

`tests/visual.spec.ts` and `tests/mobile-visual.spec.ts` use `toHaveScreenshot` (timetable, export
table, simulator desktop, simulator mobile). Baselines are committed under `tests/__screenshots__/`
as `<name>-<project>-linux.png` and are **Chromium on Linux only**; rendering depends on the system
CJK font (WenQuanYi Zen Hei, installed by `playwright install --with-deps`).

```bash
pnpm update-snapshots                          # all
pnpm exec playwright test visual --update-snapshots
```

Review the PNG diff in git before committing. A migration that intentionally changes pixels
(e.g. MUI v5 look) should regenerate them in the same PR, ideally from the CI image (download the
`playwright-test-results` artifact on failure, which contains actual/expected/diff).
Dynamic regions are masked (footer year); animations are disabled; viewport is fixed per project.

## Course data (`fixtures/course-data`)

Real NYCU data for semester 1151 crawled once (see `fixtures/README.md`); the suite never touches
the NYCU servers. Tests pick courses by id in `tests/support/courses.ts` (they assert that they exist).
To refresh:

```bash
cd crawler && uv run --project ../backend python main.py -s 1151   # writes storage/1151/<ts>/all.json + result.json
mkdir -p ../e2e/fixtures/course-data/1151 && mv storage/1151/<ts> ../e2e/fixtures/course-data/1151/
mv result.json ../e2e/fixtures/course-data/result-1151.json
```

Remove the old `<ts>` directory, update the crawl date in `fixtures/README.md`, then re-run the
suite: picks in `tests/support/courses.ts` (weekday/weekend/common courses) may need new ids -
the error message tells which one vanished. Visual baselines have to be regenerated if courses
shown in them change. (The loader uses the lexicographically newest timestamp directory.)

Transcript fixture for GPA/simulator tests: `fixtures/transcripts/transcript.txt` (synthetic, in the
registrar's tab separated copy/paste format). Hand-computed expectations are in
`tests/support/transcript.ts`.

## Scenario map

| # | scenario | spec |
| --- | --- | --- |
| 1 | anonymous landing + tutorial (+ auth redirects) | `anonymous.spec.ts` |
| 2 | simulation add / timetable position / hide / remove / persistence | `simulation.spec.ts` |
| 3 | free-time search (通識 only vs all) | `simulation.spec.ts` |
| 4 | course DB localStorage cache | `course-db-cache.spec.ts` |
| 5 | export page (weekend course, PNG download, appearance) | `export.spec.ts` |
| 6 | GPA import + numbers | `gpa.spec.ts` |
| 7 | simulator import / DnD / save / template round trip | `simulator.spec.ts` |
| 8 | mobile + swipe | `mobile.spec.ts`, `swipe.spec.ts` |
| 9 | deep links + reload | `simulation.spec.ts`, `gpa.spec.ts` |
| 10 | nickname; Google login/bind buttons must POST (`test.fail()` until the frontend is fixed) | `profile.spec.ts`, `anonymous.spec.ts` |
| 11 | visual regression | `visual.spec.ts`, `mobile-visual.spec.ts` |

## Troubleshooting

* *Port(s) already in use* - see above; choose other ports via env.
* CRA dev server exits immediately - it exits when stdin is closed unless `CI=true` (set by the harness).
* `ERR_OSSL_EVP_UNSUPPORTED` - webpack 4 on Node >= 17 needs `--openssl-legacy-provider` (set by the harness).
* The first test run waits for CRA's initial compile (up to 5 minutes timeout, ~40 s typical).
