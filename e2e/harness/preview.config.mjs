// Config for `vite preview` (run in ../frontend) that serves frontend/build and proxies /api to
// the e2e backend, so the production bundle (API base '' = same origin) works like behind the
// real reverse proxy. No imports on purpose: this file lives outside frontend/node_modules.
const api = process.env.E2E_API_URL || 'http://127.0.0.1:8000';
const port = Number(process.env.E2E_FRONTEND_PORT || 3000);

export default {
  build: { outDir: 'build' },
  preview: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    proxy: { '/api': { target: api, changeOrigin: false } },
  },
};
