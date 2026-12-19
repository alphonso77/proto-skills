# System overview

Last reviewed: __DATE__
Rests on: [ADR 0002](../adr/0002-npm-workspaces-monorepo.md), [ADR 0003](../adr/0003-api-framework.md), [ADR 0004](../adr/0004-postgres-with-drizzle.md)

## Purpose

__PURPOSE__

## Context (C4 level 1)

```mermaid
C4Context
  Person(user, "User", "Uses the web app")
  System(app, "__APP_NAME__", "Web app + API")
  SystemDb(db, "Postgres", "Primary data store")
  Rel(user, app, "Uses", "HTTPS")
  Rel(app, db, "Reads/writes", "TCP 5432")
```

## Containers (C4 level 2)

```mermaid
flowchart LR
  browser[Browser] -->|"/ (static)"| web[apps/web\nReact + Vite]
  browser -->|"/api/*"| api[apps/api\n__FRAMEWORK_TITLE__]
  api --> pg[(Postgres)]
  api -. types .- shared[packages/shared]
  web -. types .- shared
```

| Container         | Responsibility                                  | Runs as                           |
| ----------------- | ----------------------------------------------- | --------------------------------- |
| `apps/web`        | UI; calls the API via `/api`                    | Static files (nginx in Docker)    |
| `apps/api`        | HTTP API, validation, business logic, DB access | Node container, port __API_PORT__ |
| Postgres          | Persistent state                                | Managed service in prod           |
| `packages/shared` | Request/response types                          | Compile-time only                 |

## Cross-cutting concerns

- **Configuration**: environment variables only, validated at startup (`apps/api/src/config.ts`). Missing or malformed config fails fast.
- **Security baseline**: security headers (helmet), explicit CORS allow-list, rate limiting, input validation on every route, no secrets in the repo, Dependabot.
- **Observability**: structured JSON logs (pino) with request ids; `/health` (process up) and `/ready` (DB reachable).
- **Data**: schema in code, SQL migrations committed, applied by `npm run db:migrate`.
- **Extensibility seams**: add a workspace for a new service; add a module under `apps/api/src/<domain>/` for a new domain; business logic is framework-free.

## Open questions

- Authentication: not included; decide (session vs. JWT vs. hosted) in an ADR before the first external user.
- Background jobs: none yet; likely a queue table or a managed queue when needed.
