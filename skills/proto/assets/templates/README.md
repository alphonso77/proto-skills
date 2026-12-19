# __APP_NAME__

__PURPOSE__

Full-stack prototype: Node (__FRAMEWORK__) API, Postgres, React (Vite). Built to be
extended, deployed and maintained, not thrown away.

Decisions that shaped this repo are recorded in [`docs/adr/`](docs/adr/README.md).
The living design lives in [`docs/design/`](docs/design/overview.md).
Machine-readable choices from scaffolding are in [`prototype.yaml`](prototype.yaml).

## Layout

```
apps/api        __FRAMEWORK__ + Drizzle ORM + Postgres. Health, readiness, example CRUD.
apps/web        React + Vite. Talks to the API through /api.
packages/shared Types shared by API and web.
docs/           ADRs, design docs (see docs/README.md).
infra/          Deployment seams; populated by /proto-deploy.
scripts/        Repo tooling (ADR helper).
```

## Run it locally

Ports: API __API_PORT__, web __WEB_PORT__, Postgres __DB_PORT__ (all set in `.env`; `make dev` and
`make db-up` check they are free first and tell you what holds them if not).

Primary path for this repo: **__RUNTIME_LABEL__**. Both paths are supported.

### Host runtime (system Node, Postgres in Docker)

```bash
nvm use                 # Node __NODE_VERSION__ (see .nvmrc)
make install env        # deps + .env
make db-up              # Postgres on localhost:__DB_PORT__
make migrate            # apply migrations
make dev                # API on :__API_PORT__, web on :__WEB_PORT__
```

If you run your own Postgres instead of Docker, set `DATABASE_URL` in `.env` and skip `make db-up`.

### Docker runtime (everything in containers)

```bash
make env
make dev-docker         # web on :__WEB_PORT__, API on :__API_PORT__
```

## Quality gates

`make check` runs Biome (lint + format), TypeScript and Vitest. CI runs the same against a
real Postgres (`.github/workflows/ci.yml`).

## Deploying

The API ships as a single container (`apps/api/Dockerfile`), reads all config from the
environment, exposes `/health` and `/ready`, and runs migrations with `npm run db:migrate`.
That contract is what makes Railway, AWS or anything else a thin layer on top. Run
`/proto-deploy <target>` to add it, or see `infra/README.md`.

## Changing things

- New table: edit `apps/api/src/db/schema.ts`, run `npm run db:generate`, commit the migration.
- New decision: `make adr title="..."` then fill in the file it creates.
- New service: add a workspace under `apps/` or `packages/` and wire it in `package.json`.
