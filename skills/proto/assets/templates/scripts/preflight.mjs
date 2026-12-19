#!/usr/bin/env node
// Preflight for `make dev`, `make db-up`, `make dev-docker`: are the ports in .env free?
// Reports what holds a busy port (via lsof when available) so the fix is obvious.
// A port held by this project's own Docker container counts as fine (re-running db-up).
// Skip with PREFLIGHT=0.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';

if (process.env.PREFLIGHT === '0') process.exit(0);

const env = {};
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const dbPort = (() => {
  try {
    return Number(new URL(env.DATABASE_URL ?? '').port || 5432);
  } catch {
    return 5432;
  }
})();
const ports = [
  ['API_PORT', Number(env.API_PORT || 3000)],
  ['WEB_PORT', Number(env.WEB_PORT || 5173)],
  ['Postgres (DATABASE_URL)', dbPort],
  ...(env.METRO_PORT ? [['METRO_PORT', Number(env.METRO_PORT)]] : []),
];

const probe = (port) =>
  new Promise((res) => {
    const srv = createServer();
    srv.once('error', () => res(false));
    srv.listen(port, '127.0.0.1', () => srv.close(() => res(true)));
  });

function holder(port) {
  try {
    const out = execSync(`lsof -nP -iTCP:${port} -sTCP:LISTEN 2>/dev/null | tail -n +2`, {
      encoding: 'utf8',
    }).trim();
    if (!out) return '';
    const [cmd, pid] = out.split(/\s+/);
    return `${cmd} (pid ${pid})`;
  } catch {
    return '';
  }
}

let blocked = false;
for (const [label, port] of ports) {
  if (await probe(port)) continue;
  const who = holder(port);
  if (/^com\.docker|^docker|^vpnkit/i.test(who) && label.startsWith('Postgres')) continue; // our own container
  blocked = true;
  console.error(`preflight: port ${port} (${label}) is held by ${who || 'another process'}.`);
}
if (blocked) {
  console.error(
    'preflight: stop that process, or change the port in .env (and compose.yaml for Postgres). PREFLIGHT=0 skips this check.',
  );
  process.exit(1);
}
