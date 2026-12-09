import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { anonApiURL, apiURL, semester } from '../harness/env.mjs';

export { expect };
export const SEM = semester;

type Fixtures = {
  /** Plain HTTP client for the (auto-logged-in) backend. Used for seeding / verifying state. */
  api: APIRequestContext;
  /** Auto fixture: wipes all per-user server data before every test (see backend e2e_urls). */
  resetData: void;
  /** Collects uncaught page errors; fails the test if the app threw. */
  pageErrors: string[];
};

/** Third-party hosts the app's index.html pulls in. Blocked so tests are offline-deterministic. */
const EXTERNAL = /^https?:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.googletagmanager\.com|www\.google-analytics\.com)\//;

export const test = base.extend<Fixtures>({
  context: async ({ context }, use) => {
    await context.route(EXTERNAL, (route) => route.abort());
    await use(context);
  },
  api: async ({ playwright }, use) => {
    const ctx = await playwright.request.newContext({ baseURL: apiURL });
    await use(ctx);
    await ctx.dispose();
  },
  resetData: [
    async ({ api }, use) => {
      const res = await api.post('/__e2e__/reset/');
      expect(res.status(), 'backend reset endpoint (nctucourse.settings.e2e)').toBe(204);
      await use();
    },
    { auto: true },
  ],
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await use(errors);
      expect(errors, 'uncaught exceptions in the page').toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Anonymous variant: every call to the API origin is transparently sent to a second Django
 * instance that runs with TestAccountLoginMiddleware disabled, so the app sees a real
 * "not logged in" backend.
 */
export async function routeToAnonymousApi(page: Page) {
  await page.route(`${apiURL}/**`, (route) =>
    route.continue({ url: route.request().url().replace(apiURL, anonApiURL) }),
  );
}

/**
 * Intercepts navigations to the Google OAuth "begin" endpoint, records the HTTP method and form body
 * and aborts, so the browser never reaches Google.
 */
export async function captureGoogleBegin(page: Page) {
  const methods: string[] = [];
  const bodies: (string | null)[] = [];
  await page.route('**/api/login/google-oauth2*', (route) => {
    methods.push(route.request().method());
    bodies.push(route.request().postData());
    return route.abort();
  });
  return Object.assign(methods, { bodies });
}
