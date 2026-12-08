// Starts the whole stack (course data, backends, frontend) outside of Playwright, for
// iterating on tests:   pnpm stack     then in another shell:   E2E_REUSE_SERVERS=1 pnpm test
import { spawn } from 'node:child_process';
import path from 'node:path';
import { e2eRoot, frontendCmd, frontendDir, frontendEnv } from './env.mjs';

const h = (f) => path.join(e2eRoot, 'harness', f);
const procs = [];
const start = (name, cmd, args, opts = {}) => {
  const p = spawn(cmd, args, { stdio: 'inherit', shell: opts.shell ?? false, detached: true, ...opts });
  procs.push(p);
  p.on('exit', (c) => { console.log(`[stack] ${name} exited (${c})`); });
};
start('course-data', process.execPath, [h('course-server.mjs')]);
start('backend', process.execPath, [h('backend.mjs')]);
// anonymous backend needs the DB the main one creates: give it a head start
setTimeout(() => start('backend-anonymous', process.execPath, [h('backend.mjs')], {
  env: { ...process.env, E2E_ROLE: 'anonymous' },
}), 15_000);
start('frontend', frontendCmd, [], { shell: true, cwd: frontendDir, env: { ...process.env, ...frontendEnv } });
const stop = () => { for (const p of procs) { try { process.kill(-p.pid, 'SIGTERM'); } catch {} } setTimeout(() => process.exit(0), 1500); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
