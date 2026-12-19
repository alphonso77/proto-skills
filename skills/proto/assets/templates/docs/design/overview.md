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
__IF_MOBILE__
  phone[Expo Go\napps/mobile] -->|"http://LAN-IP:__API_PORT__/api/*"| api
__END_IF__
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
- **Extensibility seams**: add a workspace for a new service; add a module under `apps/api/src/<domain>/` for a new domain; business logic is framework-free. The placeholder entity is `__ENTITY__`.

__IF_LIVE__
## Live updates

The API keeps an in-memory set of open server-sent-event responses (`apps/api/src/events.ts`)
and sends a payload-free `__ENTITY__-changed` event on connect and after each create or delete.
Clients refetch the list on each event, so the database stays the source of truth. The hub is
per process: before running more than one API instance, move the signal to a shared bus
(Postgres LISTEN/NOTIFY or Redis) and record it in an ADR.
__END_IF__
__IF_MOBILE__
## Mobile client

`apps/mobile` is an Expo app run in Expo Go on a phone. It has no dev proxy, so it reads an
absolute API URL from `EXPO_PUBLIC_API_URL` (the Mac's LAN address, printed by `make mobile`).
Native `fetch` has no CORS, so the API allow-list does not apply to it.
__END_IF__

## Open questions

- Authentication: not included; decide (session vs. JWT vs. hosted) in an ADR before the first external user.
- Background jobs: none yet; likely a queue table or a managed queue when needed.
