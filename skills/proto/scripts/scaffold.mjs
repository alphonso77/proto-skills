#!/usr/bin/env node
// Deterministic scaffolder. Reads answers (flags or a prototype.yaml), renders the template
// tree in ../assets/templates into the target directory, overlays the framework variant and
// any enabled feature overlays, and writes prototype.yaml into the result so re-runs and
// later skills can read the decisions.
//
//   node scaffold.mjs --out ./my-app --app-name my-app --framework fastify --runtime host --deploy railway
//   node scaffold.mjs --out ./my-app --app-name my-app --mobile expo --entity notes
//   node scaffold.mjs --out ./my-app --from prototype.yaml
//   node scaffold.mjs --probe-ports [3000 5173 5432 8081]   -> JSON: which ports are free here
//
// Template mechanics:
//   __UPPER_SNAKE__             substituted in text files and in file names
//   __IF_X__ ... __END_IF__     lines kept only when flag X is on (X: LIVE, MOBILE); __IF_NOT_X__ inverts
//   apps/api/__variants__/<fw>  overlaid on apps/api for the chosen framework
//   __features__/<name>/        overlaid when that feature is on (live, mobile)
//   __ADR__ in a file name      replaced by the next free ADR number (0007, 0008, ...)
// No dependencies: runs with any Node >= 20.
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = join(here, '..', 'assets', 'templates');

const DEFAULTS = {
  app_name: '',
  framework: 'fastify', // fastify | express
  runtime: 'host', // host | docker
  deploy_target: 'undecided', // railway | aws | undecided
  mobile: 'none', // none | expo
  live_updates: '', // none | sse; empty = sse when mobile is on, else none
  entity: 'items', // plural, lowercase; the placeholder domain object
  api_port: '3000',
  web_port: '5173',
  db_port: '5432',
  metro_port: '8081',
  node_version: '24',
  purpose: 'Describe what this app is for and who uses it.',
};
const CHOICES = {
  framework: ['fastify', 'express'],
  runtime: ['host', 'docker'],
  deploy_target: ['railway', 'aws', 'undecided'],
  mobile: ['none', 'expo'],
  live_updates: ['none', 'sse'],
};
// Entity names that would collide with routes or identifiers in the template.
const RESERVED_ENTITIES = new Set(['health', 'ready', 'events', 'api', 'db', 'config', 'app', 'server']);

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2).replace(/-/g, '_');
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = 'true';
    else out[key] = argv[++i];
  }
  return out;
}

// Flat YAML only: `key: value`, comments, blank lines. Enough for prototype.yaml.
function parseFlatYaml(text) {
  const out = {};
  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

function fail(msg) {
  console.error(`scaffold: ${msg}`);
  process.exit(1);
}

// --probe-ports: report whether the default (or given) ports are free, so the skill can
// pick alternatives before the interview instead of discovering a clash at `make dev`.
if (process.argv.includes('--probe-ports')) {
  const given = process.argv
    .slice(process.argv.indexOf('--probe-ports') + 1)
    .filter((a) => /^\d+$/.test(a));
  const ports = given.length
    ? given
    : [DEFAULTS.api_port, DEFAULTS.web_port, DEFAULTS.db_port, DEFAULTS.metro_port];
  const canBind = (port, host) =>
    new Promise((res) => {
      const srv = createServer();
      // Without IPv6 the '::' and '::1' binds fail; that says nothing about the port.
      srv.once('error', (e) => res(e.code !== 'EADDRINUSE' && e.code !== 'EACCES'));
      srv.listen(Number(port), host, () => srv.close(() => res(true)));
    });
  // macOS lets 127.0.0.1:N bind while another process holds *:N (and the reverse), so a
  // single-address probe misses clashes: Docker publishes on *:N, Vite may hold only [::1]:N.
  // Keep in step with assets/templates/scripts/preflight.mjs.
  const probe = async (port) => {
    for (const host of ['127.0.0.1', '::1', '0.0.0.0', '::']) {
      if (!(await canBind(port, host))) return false;
    }
    return true;
  };
  const out = {};
  for (const p of ports) out[p] = (await probe(p)) ? 'free' : 'busy';
  console.log(JSON.stringify(out));
  process.exit(0);
}

const ALIASES = { deploy: 'deploy_target', name: 'app_name', target: 'deploy_target', live: 'live_updates' };
const KNOWN = new Set([...Object.keys(DEFAULTS), 'out', 'from', 'force']);
const args = parseArgs(process.argv.slice(2));
for (const [k, v] of Object.entries(args)) {
  if (ALIASES[k]) {
    args[ALIASES[k]] = v;
    delete args[k];
  }
}
for (const k of Object.keys(args)) if (!KNOWN.has(k)) fail(`unknown option --${k.replace(/_/g, '-')}`);
const fromFile = args.from ? parseFlatYaml(readFileSync(resolve(args.from), 'utf8')) : {};
delete fromFile.scaffolded_on;
const answers = { ...DEFAULTS, ...fromFile, ...args };
delete answers.from;
delete answers.out;
delete answers.force;
if (!answers.live_updates) answers.live_updates = answers.mobile === 'expo' ? 'sse' : 'none';

if (!args.out) fail('--out <dir> is required');
if (!answers.app_name) fail('--app-name is required (lowercase, digits, hyphens)');
if (!/^[a-z][a-z0-9-]*$/.test(answers.app_name)) fail('app_name must match ^[a-z][a-z0-9-]*$');
if (!/^[a-z][a-z0-9_]*$/.test(answers.entity)) fail('entity must be a lowercase plural noun matching ^[a-z][a-z0-9_]*$');
if (RESERVED_ENTITIES.has(answers.entity)) fail(`entity "${answers.entity}" collides with a route or identifier; pick another`);
for (const [k, allowed] of Object.entries(CHOICES)) {
  if (!allowed.includes(answers[k])) fail(`${k} must be one of ${allowed.join(', ')} (got "${answers[k]}")`);
}
for (const k of ['api_port', 'web_port', 'db_port', 'metro_port']) {
  if (!/^\d{2,5}$/.test(answers[k])) fail(`${k} must be a port number`);
}

const outDir = resolve(args.out);
if (existsSync(outDir) && readdirSync(outDir).length && args.force !== 'true') {
  fail(`${outDir} is not empty; pass --force to scaffold into it anyway`);
}

const date = new Date().toISOString().slice(0, 10);
const dbName = answers.app_name.replace(/-/g, '_');
const isFastify = answers.framework === 'fastify';
const isDocker = answers.runtime === 'docker';
const deploy = answers.deploy_target;
const flags = { LIVE: answers.live_updates === 'sse', MOBILE: answers.mobile === 'expo' };

// Entity name forms. Singular is naive on purpose (notes -> note, entries -> entry,
// boxes -> box); pass an already-singular-looking name if the heuristic misses.
const entity = answers.entity;
const entityOne = entity.endsWith('ies')
  ? `${entity.slice(0, -3)}y`
  : /(ses|xes|zes|ches|shes)$/.test(entity)
    ? entity.slice(0, -2)
    : entity.endsWith('s')
      ? entity.slice(0, -1)
      : entity;
const pascal = (s) => s.replace(/(^|_)([a-z0-9])/g, (_, __, c) => c.toUpperCase());

const vars = {
  APP_NAME: answers.app_name,
  DB_NAME: dbName,
  API_PORT: answers.api_port,
  WEB_PORT: answers.web_port,
  DB_PORT: answers.db_port,
  METRO_PORT: answers.metro_port,
  NODE_VERSION: answers.node_version,
  DATE: date,
  PURPOSE: answers.purpose,
  ENTITY: entity,
  ENTITY_ONE: entityOne,
  ENTITY_PASCAL: pascal(entityOne),
  ENTITY_PASCAL_PLURAL: pascal(entity),
  SAFE_AREA_VERSION: '~5.11.1',
  FRAMEWORK: answers.framework,
  FRAMEWORK_TITLE: isFastify ? 'Fastify' : 'Express',
  FRAMEWORK_DECISION: isFastify
    ? 'Fastify. Schema-based validation and built-in structured logging match the security and observability baseline this prototype wants from day one, and the plugin model keeps modules encapsulated as the API grows.'
    : 'Express 5. It is the framework the widest range of engineers already know, which matters more for a prototype that others will pick up than raw throughput; Express 5 forwards async errors natively, removing the classic footgun.',
  FRAMEWORK_GOOD: isFastify
    ? 'fast; validation, logging and request ids come built in; encapsulated plugins.'
    : 'largest ecosystem and hiring pool; nearly every tutorial and middleware applies.',
  FRAMEWORK_COST: isFastify
    ? 'fewer engineers know it; some Express middleware needs a wrapper.'
    : 'validation, logging and rate limiting are bolted on (zod, pino, express-rate-limit) rather than built in.',
  RUNTIME: answers.runtime,
  RUNTIME_LABEL: isDocker ? 'Docker (everything in containers)' : 'host (system Node, Postgres in Docker)',
  RUNTIME_DECISION: isDocker
    ? 'Docker runtime is primary: `make dev-docker` builds and runs API, web and Postgres with one command, so the environment is identical for everyone and matches the deploy artefact. Host runtime remains documented for debugging.'
    : 'Host runtime is primary: `make dev` runs API and web with the system Node (pinned via `.nvmrc`), while Postgres runs in Docker via `make db-up`. Docker runtime remains available via `make dev-docker` for parity checks.',
  RUNTIME_GOOD: isDocker
    ? 'zero host setup beyond Docker; what runs locally is what ships.'
    : 'sub-second reloads, native debugger attach, no image rebuilds.',
  RUNTIME_COST: isDocker
    ? 'slower rebuilds; debugging through a container boundary.'
    : 'contributors need nvm and Node installed; small risk of host/prod drift (mitigated by CI running in a container).',
  DEPLOY_TARGET: deploy,
  DEPLOY_TARGET_TITLE: deploy === 'aws' ? 'AWS' : deploy === 'railway' ? 'Railway' : 'deferred',
  DEPLOY_STATUS: deploy === 'undecided' ? 'proposed' : 'accepted',
  DEPLOY_DECISION:
    deploy === 'railway'
      ? 'Railway. For a prototype that needs a public URL quickly with managed Postgres and minimal infrastructure code, Railway gives the shortest path; the container contract keeps AWS open later.'
      : deploy === 'aws'
        ? 'AWS: ECS Fargate for the API container, RDS Postgres, defined with infrastructure-as-code in `infra/`. Chosen for control, compliance options and a path that scales without replatforming.'
        : 'Deferred. Keep the deployment contract (container, env config, health endpoints, one-shot migrations) and decide when the first external user appears. Record the choice by superseding this ADR.',
  DEPLOY_CONSEQUENCES:
    deploy === 'railway'
      ? 'Good: minutes to a URL; managed database backups. Accepted cost: less control over networking and scaling; vendor-specific config.'
      : deploy === 'aws'
        ? 'Good: full control, VPC networking, IAM. Accepted cost: more IaC to write and operate; higher fixed cost for a small app.'
        : 'Good: no premature lock-in. Accepted cost: no public environment yet; the decision is still owed.',
};

// Conditional blocks first (so a dropped block can contain placeholders), then placeholders.
const COND = /^[ \t]*__IF_(NOT_)?([A-Z]+)__[ \t]*\r?\n([\s\S]*?)^[ \t]*__END_IF__[ \t]*\r?\n?/gm;
function render(s) {
  const withBlocks = s.replace(COND, (_, not, flag, body) => {
    if (!(flag in flags)) fail(`unknown template flag __IF_${flag}__`);
    const on = not ? !flags[flag] : flags[flag];
    return on ? body : '';
  });
  if (/__(IF_[A-Z_]+|END_IF)__/.test(withBlocks)) fail('unbalanced __IF__/__END_IF__ block');
  return withBlocks.replace(/__([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)__/g, (m, k) => (k in vars ? vars[k] : m));
}

function walk(dir, fn) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, fn);
    else fn(p);
  }
}

const TEXT_EXT =
  /\.(md|json|ts|tsx|mjs|js|css|html|yaml|yml|toml|sql|template|conf|sh)$|^(Makefile|Dockerfile|\.gitignore|\.nvmrc|\.editorconfig|\.env\.example|\.adr-dir)$/;
const isText = (p) => TEXT_EXT.test(p.split('/').pop());

let adrNext = 7; // 0001-0006 are the fixed seeds
function nextAdr() {
  return String(adrNext++).padStart(4, '0');
}

mkdirSync(outDir, { recursive: true });
let count = 0;
function emit(src, rel) {
  let name = render(rel);
  if (name.includes('__ADR__')) name = name.replace('__ADR__', nextAdr());
  const dest = join(outDir, name);
  mkdirSync(dirname(dest), { recursive: true });
  if (isText(src)) {
    let text = render(readFileSync(src, 'utf8'));
    if (text.includes('__ADR__')) text = text.replace(/__ADR__/g, name.match(/(\d{4})-/)?.[1] ?? '');
    if (!text.trim()) return; // a file whose whole content was gated off
    writeFileSync(dest, text);
  } else {
    cpSync(src, dest);
  }
  count++;
}

// 1. Base tree (skipping variant and feature directories).
walk(TEMPLATES, (src) => {
  const rel = relative(TEMPLATES, src);
  if (rel.includes('__variants__') || rel.startsWith('__features__')) return;
  emit(src, rel);
});
// 2. Framework variant overlay: apps/api/__variants__/<framework>/** -> apps/api/**
const variantDir = join(TEMPLATES, 'apps', 'api', '__variants__', answers.framework);
walk(variantDir, (src) => emit(src, join('apps', 'api', relative(variantDir, src))));
// 3. Feature overlays, in a fixed order so ADR numbers are stable.
for (const [feature, on] of [
  ['mobile', flags.MOBILE],
  ['live', flags.LIVE],
]) {
  if (!on) continue;
  const dir = join(TEMPLATES, '__features__', feature);
  if (existsSync(dir)) walk(dir, (src) => emit(src, relative(dir, src)));
}

// Record the decisions in the result, so re-runs and /proto-deploy can read them.
const record = [
  '# Decisions made when this repository was scaffolded by /proto.',
  '# Human-readable reasoning is in docs/adr/. Re-scaffold: node scaffold.mjs --from prototype.yaml',
  `scaffolded_on: ${date}`,
  ...Object.entries(answers).map(([k, v]) => `${k}: ${v}`),
  '',
].join('\n');
writeFileSync(join(outDir, 'prototype.yaml'), record);

for (const f of ['scripts/adr.mjs', 'scripts/preflight.mjs']) {
  const p = join(outDir, f);
  if (existsSync(p)) chmodSync(p, 0o755);
}
// The ADR index is generated, so generate it now rather than leaving it to the first `make adr`.
execFileSync(process.execPath, [join(outDir, 'scripts', 'adr.mjs'), 'index'], { cwd: outDir, stdio: 'ignore' });

console.log(`Scaffolded ${count} files into ${outDir}`);
console.log(JSON.stringify(answers, null, 2));
