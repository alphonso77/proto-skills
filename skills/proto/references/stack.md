# What the template contains and where the seams are

Read this when you need to answer "where do I add X" or adjust the generated project
without opening every file.

## Tree

```
<app>/
├── package.json            npm workspaces (apps/*, packages/*); root scripts: lint, typecheck, test, check, build, db:*, adr
├── tsconfig.base.json      strict TS shared by all workspaces
├── biome.json              lint + format (Markdown excluded)
├── compose.yaml            postgres (always) + api/web under profile "full"
├── Makefile                dev, dev-docker, db-up, migrate, check, adr ... (`make help`)
├── .env.example            the configuration contract; .env is git-ignored
├── .nvmrc                  22
├── prototype.yaml          answers given at scaffold time (machine-readable decisions)
├── .github/workflows/ci.yml  lint, typecheck, migrate, test (real Postgres service), build
├── .github/dependabot.yml  npm, actions, docker; minor+patch grouped
├── docs/                   README (conventions), adr/ (0001-0006 + template), design/ (overview, data-model, api)
├── infra/README.md         the deploy contract; filled by /proto-deploy
├── scripts/adr.mjs         `adr new "Title"` and `adr index`
├── apps/api/
│   ├── src/config.ts       zod-validated env; fail fast
│   ├── src/app.ts          framework wiring: helmet, cors, rate limit, logging, routes, error envelope
│   ├── src/server.ts       entry; graceful shutdown on SIGINT/SIGTERM
│   ├── src/db/{schema,client,migrate}.ts   Drizzle schema, pool + ping, one-shot migrator
│   ├── src/<entity>/service.ts  framework-free business logic: list, create, remove (the pattern to copy per domain)
│   ├── src/events.ts       (live updates only) in-memory SSE hub: attach, publish, closeAll
│   ├── drizzle/            committed SQL migrations + meta journal
│   ├── Dockerfile          multi-stage, non-root, HEALTHCHECK
│   └── vitest + tests      /health and 404 envelope without DB; create/list/delete, /ready and (live) a real-socket SSE test with DATABASE_URL
├── apps/web/
│   ├── vite.config.ts      proxies /api, /health, /ready to the API in dev
│   ├── src/api.ts          typed fetch client using packages/shared types
│   ├── src/App.tsx         health badge, list/create/delete, (live) EventSource refetch
│   ├── Dockerfile          build -> nginx; nginx.conf.template proxies /api to ${API_UPSTREAM}
├── apps/mobile/            (mobile=expo) Expo app: App.tsx (one screen), src/api.ts (absolute URL from EXPO_PUBLIC_API_URL),
│                           src/useChangeEvents.ts (SSE over expo/fetch, reconnects on foreground), assets/ icons
└── packages/shared/src/index.ts   <Entity>, Create<Entity>Request, Health/Ready responses, ApiError
```

## Contracts the rest relies on

- **Error envelope**: `{ error: { code, message } }`; zod errors -> 400 `VALIDATION_ERROR`; unknown -> 500 `INTERNAL` without leaking the message.
- **Health vs ready**: `/health` never touches dependencies; `/ready` does `SELECT 1`. Orchestrators and load balancers get the right one.
- **Config**: only `process.env`, validated once in `config.ts`. Adding a setting = add it to the schema and to `.env.example`.
- **Migrations**: `npm run db:generate` after editing `schema.ts`; commit the SQL; `npm run db:migrate` is what CI and deploy targets run.
- **Types**: `packages/shared` is types-only (`import type`), so it never needs building and disappears at runtime. Metro resolves it the same way for the phone.
- **Bodyless requests**: the web and mobile clients send `content-type: application/json` only with a body (Fastify rejects a bodyless request that claims JSON) and return `undefined` on 204.

## Seams for growth

| Want to add            | Do this                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| A domain (e.g. orders) | `apps/api/src/orders/service.ts` + routes in `app.ts` + table in `schema.ts` + types in shared + UI. Mirror the placeholder entity. |
| Live updates for a new domain | `events.publish()` after each write; clients listen for `<entity>-changed` and refetch. |
| More than one API instance | Move the SSE hub to Postgres LISTEN/NOTIFY or Redis first (the ADR says so).           |
| Auth                   | Decide in an ADR first (session vs JWT vs hosted). Add a plugin/middleware in `app.ts`; keep services unaware of HTTP. |
| Background jobs        | Start with a `jobs` table and a worker entry `apps/api/src/worker.ts`; promote to a queue service when needed. ADR. |
| Another service        | New workspace under `apps/`; add to CI matrix and compose.                               |
| Swap framework         | Only `app.ts`, `server.ts`, tests and `package.json` change; services are untouched. |
| pnpm / Turborepo       | Fine when install or build time hurts; ADR 0002 says when.                               |

## Security baseline included

helmet (headers), explicit CORS allow-list (empty list = deny browsers), rate limit 300/min,
body size limit, zod validation on every input, non-root container user, no secrets in repo,
Dependabot, `x-powered-by` off (Express). Not included and worth an ADR early: auth,
CSRF strategy if cookies are used, audit logging.
