#!/usr/bin/env node
// Preflight for the Makefile: are the ports a target is about to bind free?
//   node scripts/preflight.mjs [api] [web] [db] [metro] [--docker]     (default: api web)
// api, web and metro come from .env; db is the port compose.yaml publishes for Postgres.
// Reports what holds a busy port so the fix is obvious. This project's own Postgres
// container is always fine (re-running db-up); with --docker its api and web containers are
// too (re-running dev-docker). Skip with PREFLIGHT=0.
import { execFileSync } from 'node:child_process';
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
const compose = existsSync('compose.yaml') ? readFileSync('compose.yaml', 'utf8') : '';
const dbPort = Number(compose.match(/["'\s](\d+):5432\b/)?.[1] ?? 5432);
// Same precedence as docker compose: shell, then .env, then the file.
const project =
  process.env.COMPOSE_PROJECT_NAME ||
  env.COMPOSE_PROJECT_NAME ||
  compose.match(/^name:\s*(\S+)/m)?.[1];
const PORTS = {
  api: ['API_PORT', Number(env.API_PORT || 3000)],
  web: ['WEB_PORT', Number(env.WEB_PORT || 5173)],
  db: ['Postgres', dbPort],
  metro: ['METRO_PORT', Number(env.METRO_PORT || 8081)],
};

const args = process.argv.slice(2);
const docker = args.includes('--docker');
const names = args.filter((a) => a !== '--docker');
const unknown = names.filter((n) => !Object.hasOwn(PORTS, n));
if (unknown.length) {
  console.error(`preflight: unknown port name ${unknown.join(', ')} (use ${Object.keys(PORTS)})`);
  process.exit(2);
}

const canBind = (port, host) =>
  new Promise((res) => {
    const srv = createServer();
    // Without IPv6 the '::' and '::1' binds fail; that says nothing about the port.
    srv.once('error', (e) => res(e.code !== 'EADDRINUSE' && e.code !== 'EACCES'));
    srv.listen(port, host, () => srv.close(() => res(true)));
  });
// macOS lets 127.0.0.1:N bind while another process holds *:N (and the reverse), so a
// single-address probe misses clashes: Docker publishes on *:N, Vite may hold only [::1]:N.
const isFree = async (port) => {
  for (const host of ['127.0.0.1', '::1', '0.0.0.0', '::']) {
    if (!(await canBind(port, host))) return false;
  }
  return true;
};

const run = (cmd, cmdArgs) => {
  try {
    return execFileSync(cmd, cmdArgs, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};
const listeners = (port) =>
  run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN'])
    .split('\n')
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .map((f) => ({ who: `${f[0]} (pid ${f[1]})`, pid: f[1], address: f.at(-2) ?? '' }));

function holder(port) {
  // Docker first: lsof only ever says "com.docker", not which container or project.
  const format = '{{.Label "com.docker.compose.project"}}\t{{.Names}}';
  const container = run('docker', ['ps', '--filter', `publish=${port}`, '--format', format]);
  if (container) {
    const [owner, name] = container.split('\n')[0].split('\t');
    if (!project || owner !== project) return { ours: false, who: `Docker container ${name}` };
    // On macOS another server can hold localhost:N while our container holds *:N, and then
    // localhost reaches that server instead of the container.
    const all = listeners(port);
    const wildcard = new Set(all.filter((l) => l.address.startsWith('*:')).map((l) => l.pid));
    const shadow = wildcard.size && all.find((l) => !wildcard.has(l.pid));
    if (shadow) return { ours: false, who: `${shadow.who}, in front of container ${name}` };
    return { ours: true, who: `Docker container ${name}` };
  }
  return { ours: false, who: listeners(port)[0]?.who ?? 'another process' };
}

let blocked = false;
for (const name of names.length ? names : ['api', 'web']) {
  const [label, port] = PORTS[name];
  if (await isFree(port)) continue;
  const { ours, who } = holder(port);
  if (ours && (docker || name === 'db')) continue;
  blocked = true;
  console.error(`preflight: port ${port} (${label}) is held by ${who}.`);
}
if (blocked) {
  console.error(
    'preflight: stop it, or change the port in .env (for Postgres: in compose.yaml and DATABASE_URL). PREFLIGHT=0 skips this check.',
  );
  process.exit(1);
}
