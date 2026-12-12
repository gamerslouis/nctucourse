# nctucourse frontend

React 16 + Material-UI v4 single page app, built with [Vite](https://vite.dev/) and tested with
[Vitest](https://vitest.dev/). Package manager: [pnpm](https://pnpm.io/) (version pinned in
`package.json` `packageManager`; `corepack enable` will pick it up). Requires Node.js >= 22.12.

## Scripts

Run in this directory:

| Command | What it does |
| --- | --- |
| `pnpm install` | install dependencies (`--frozen-lockfile` in CI) |
| `pnpm dev` (or `pnpm start`) | dev server on http://127.0.0.1:3000 with hot reload. Override with `pnpm dev --port 3100` |
| `pnpm build` | production build into `build/` (this is the directory that gets deployed) |
| `pnpm preview` | serve `build/` locally on http://127.0.0.1:3000. The production bundle calls the API on its own origin, so `/api` is not proxied here |
| `pnpm test` | run the unit tests once (`pnpm test:watch` for watch mode) |
| `pnpm lint` | ESLint (flat config in `eslint.config.mjs`); errors fail CI, warnings are a cleanup to-do list (`pnpm lint:fix` applies safe autofixes) |

The dev server must stay on `127.0.0.1:3000`: the OAuth redirects configured in the backend's
development settings point there.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_HOST` | `http://127.0.0.1:8000` | API base URL in development (in production the API is same-origin and this is ignored). `REACT_APP_HOST`, the name used before the Vite migration, still works. |

Put overrides in `frontend/.env.local` (git-ignored) or export them in the shell. See
`src/Util/dev.js`.

## Tests

Unit tests (`src/**/*.test.{js,jsx}`) cover the pure data utilities (`Util/dataUtil`,
`Pages/simulator/utilities.js`) and the localStorage cache logic of the Redux actions. Some of
them read the synthetic transcript and 1151 course data from `../e2e/fixtures`. The browser-level
tests live in `../e2e` (Playwright).

## Browser support

The build targets Chrome 87, Edge 88, Firefox 78 and Safari 14 or newer (`build.target` in
`vite.config.mjs`).
