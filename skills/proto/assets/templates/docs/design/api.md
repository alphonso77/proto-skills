# API

Last reviewed: __DATE__
Rests on: [ADR 0003](../adr/0003-api-framework.md)

Base path: `/api/v1`. JSON in, JSON out. Errors are `{ "error": { "code", "message" } }`.

| Method | Path            | Purpose                | Notes                          |
| ------ | --------------- | ---------------------- | ------------------------------ |
| GET    | `/health`       | Liveness               | No dependencies touched        |
| GET    | `/ready`        | Readiness              | Runs `SELECT 1` against the DB |
| GET    | `/api/v1/__ENTITY__`        | List __ENTITY__        | Placeholder entity                    |
| POST   | `/api/v1/__ENTITY__`        | Create one `{ name }`  | Validated; 201 on success             |
| DELETE | `/api/v1/__ENTITY__/:id`    | Delete one             | 204; 404 when absent; 400 on a bad id |
__IF_LIVE__
| GET    | `/api/v1/__ENTITY__/events` | Server-sent events     | `__ENTITY__-changed` on connect and after every change |
__END_IF__

## Conventions

- Version in the path; breaking changes go to `/api/v2` and get an ADR.
- Validate every request body and query with a schema; never trust the client.
- Types for request/response bodies live in `packages/shared` and are imported by both sides.
