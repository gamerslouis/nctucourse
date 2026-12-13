// Fails (exit 1) if any given TCP port on 127.0.0.1 / localhost is already in use.
// We never kill foreign processes: we just report and stop.
import net from 'node:net';

const names = process.argv.slice(2);
const busy = [];
for (const spec of names) {
  const [label, port] = spec.split('=');
  for (const host of ['127.0.0.1', '::1']) {
    const used = await new Promise((resolve) => {
      const s = net.connect({ port: Number(port), host });
      s.once('connect', () => { s.destroy(); resolve(true); });
      s.once('error', () => resolve(false));
    });
    if (used) { busy.push(`${label} port ${port} (${host})`); break; }
  }
}
if (busy.length) {
  console.error(
    `Port(s) already in use: ${busy.join(', ')}.\n` +
    'Stop whatever is using them, or pick other ports via E2E_FRONTEND_PORT / E2E_API_PORT / ' +
    'E2E_ANON_API_PORT / E2E_COURSE_PORT, or set E2E_REUSE_SERVERS=1 to use an already running stack.',
  );
  process.exit(1);
}
