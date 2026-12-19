#!/usr/bin/env node
// Deterministic scaffolder. Reads answers (flags or a prototype.yaml), renders the template
// tree in ../assets/templates into the target directory, picks the framework variant, and
// writes prototype.yaml into the result so re-runs and later skills can read the decisions.
//
//   node scaffold.mjs --out ./my-app --app-name my-app --framework fastify --runtime host --deploy railway
//   node scaffold.mjs --out ./my-app --from prototype.yaml
//   node scaffold.mjs --probe-ports [3000 5173 5432]   -> JSON: which ports are free on this machine
//
// No dependencies: runs with any Node >= 20.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
  api_port: '3000',
  web_port: '5173',
  db_port: '5432',
  node_version: '22',
  purpose: 'Describe what this app is for and who uses it.',
};
const CHOICES = {
  framework: ['fastify', 'express'],
  runtime: ['host', 'docker'],
  deploy_target: ['railway', 'aws', 'undecided'],
};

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
  const given = process.argv.slice(process.argv.indexOf('--probe-ports') + 1).filter((a) => /^\d+$/.test(a));
  const ports = given.length ? given : [DEFAULTS.api_port, DEFAULTS.web_port, DEFAULTS.db_port];
  const probe = (port) =>
    new Promise((res) => {
      const srv = createServer();
      srv.once('error', () => res(false));
      srv.listen(Number(port), '127.0.0.1', () => srv.close(() => res(true)));
    });
  const out = {};
  for (const p of ports) out[p] = (await probe(p)) ? 'free' : 'busy';
  console.log(JSON.stringify(out));
  process.exit(0);
}

const ALIASES = { deploy: 'deploy_target', name: 'app_name', target: 'deploy_target' };
const KNOWN = new Set([...Object.keys(DEFAULTS), 'out', 'from', 'force']);
const args = parseArgs(process.argv.slice(2));
for (const [k, v] of Object.entries(args)) {
  if (ALIASES[k]) { args[ALIASES[k]] = v; delete args[k]; }
}
for (const k of Object.keys(args)) if (!KNOWN.has(k)) fail(`unknown option --${k.replace(/_/g, '-')}`);
const fromFile = args.from ? parseFlatYaml(readFileSync(resolve(args.from), 'utf8')) : {};
delete fromFile.scaffolded_on;
const answers = { ...DEFAULTS, ...fromFile, ...args };
delete answers.from;
delete answers.out;
delete answers.force;

if (!args.out) fail('--out <dir> is required');
if (!answers.app_name) fail('--app-name is required (lowercase, digits, hyphens)');
if (!/^[a-z][a-z0-9-]*$/.test(answers.app_name)) fail('app_name must match ^[a-z][a-z0-9-]*$');
for (const [k, allowed] of Object.entries(CHOICES)) {
  if (!allowed.includes(answers[k])) fail(`${k} must be one of ${allowed.join(', ')} (got "${answers[k]}")`);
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

const vars = {
  APP_NAME: answers.app_name,
  DB_NAME: dbName,
  API_PORT: answers.api_port,
  WEB_PORT: answers.web_port,
  DB_PORT: answers.db_port,
  NODE_VERSION: answers.node_version,
  DATE: date,
  PURPOSE: answers.purpose,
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

const render = (s) => s.replace(/__([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)__/g, (m, k) => (k in vars ? vars[k] : m));

function walk(dir, fn) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, fn);
    else fn(p);
  }
}

const TEXT_EXT = /\.(md|json|ts|tsx|mjs|js|css|html|yaml|yml|toml|template|conf|sh)$|^(Makefile|Dockerfile|\.gitignore|\.nvmrc|\.editorconfig|\.env\.example|\.adr-dir)$/;
const isText = (p) => TEXT_EXT.test(p.split('/').pop());

mkdirSync(outDir, { recursive: true });
let count = 0;
walk(TEMPLATES, (src) => {
  const rel = relative(TEMPLATES, src);
  if (rel.includes('__variants__')) return; // handled below
  const dest = join(outDir, render(rel));
  mkdirSync(dirname(dest), { recursive: true });
  if (isText(src)) writeFileSync(dest, render(readFileSync(src, 'utf8')));
  else cpSync(src, dest);
  count++;
});

// Framework variant overlay: apps/api/__variants__/<framework>/** -> apps/api/**
const variantDir = join(TEMPLATES, 'apps', 'api', '__variants__', answers.framework);
walk(variantDir, (src) => {
  const dest = join(outDir, 'apps', 'api', relative(variantDir, src));
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, render(readFileSync(src, 'utf8')));
  count++;
});

// Record the decisions in the result, so re-runs and /proto-deploy can read them.
const record = [
  '# Decisions made when this repository was scaffolded by /proto.',
  '# Human-readable reasoning is in docs/adr/. Re-scaffold: node scaffold.mjs --from prototype.yaml',
  `scaffolded_on: ${date}`,
  ...Object.entries(answers).map(([k, v]) => `${k}: ${v}`),
  '',
].join('\n');
writeFileSync(join(outDir, 'prototype.yaml'), record);

// Executable bits are lost by writeFileSync; restore for scripts.
for (const f of ['scripts/adr.mjs']) {
  const p = join(outDir, f);
  if (existsSync(p)) import('node:fs').then((fs) => fs.chmodSync(p, 0o755));
}

console.log(`Scaffolded ${count} files into ${outDir}`);
console.log(JSON.stringify(answers, null, 2));
