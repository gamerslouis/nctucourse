import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Production deploys serve `build/` (same path CRA used), and the OAuth dev redirects in the
// backend (settings/development.py) point at http://127.0.0.1:3000, hence host/port below.
export default defineConfig({
  plugins: [react()],
  // VITE_HOST is the API base for dev; REACT_APP_HOST (CRA era) keeps working.
  envPrefix: ['VITE_', 'REACT_APP_'],
  server: {
    host: '127.0.0.1',
    port: 3000,
  },
  preview: {
    host: '127.0.0.1',
    port: 3000,
  },
  build: {
    outDir: 'build',
    // Roughly the old CRA browserslist (">0.2%, not dead, not op_mini all") for a 2026 audience:
    // anything from the last ~5 years. No legacy plugin: the old targets are long dead.
    target: ['chrome87', 'edge88', 'firefox78', 'safari14'],
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: ['./src/test/setup.js'],
    restoreMocks: true,
    // Like the Vite bundle (which follows axios-hooks' `module` field), load axios-hooks' ES build so it
    // shares the app's axios instance; its CJS `main` would pull in a second, node-flavoured axios.
    alias: { 'axios-hooks': 'axios-hooks/es/index.js' },
    server: { deps: { inline: ['axios-hooks'] } },
  },
});
