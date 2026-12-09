// Tiny static server for the course-data fixtures (replacement for crawler/simpleserver.py).
// CORS: allows the frontend origin with credentials, like the production course file host.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { baseURL, courseDataDir, coursePort } from './env.mjs';

const allowOrigin = new URL(baseURL).origin;
const root = path.resolve(courseDataDir);

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }
  const { pathname } = new URL(req.url ?? '/', 'http://x');
  if (pathname === '/healthz') {
    res.writeHead(200).end('ok');
    return;
  }
  let file;
  try {
    file = path.resolve(root, '.' + decodeURIComponent(pathname));
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': file.endsWith('.json') ? 'application/json' : 'application/octet-stream',
    'Content-Length': fs.statSync(file).size,
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(file).pipe(res);
});

server.listen(coursePort, '127.0.0.1', () =>
  console.log(`[course-server] ${root} on http://127.0.0.1:${coursePort} (CORS ${allowOrigin})`),
);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
