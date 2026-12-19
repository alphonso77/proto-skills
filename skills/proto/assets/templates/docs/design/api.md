# API

Last reviewed: __DATE__
Rests on: [ADR 0003](../adr/0003-api-framework.md)

Base path: `/api/v1`. JSON in, JSON out. Errors are `{ "error": { "code", "message" } }`.

| Method | Path            | Purpose                | Notes                          |
| ------ | --------------- | ---------------------- | ------------------------------ |
| GET    | `/health`       | Liveness               | No dependencies touched        |
| GET    | `/ready`        | Readiness              | Runs `SELECT 1` against the DB |
| GET    | `/api/v1/items` | List items             | Placeholder entity             |
| POST   | `/api/v1/items` | Create item `{ name }` | Validated; 201 on success      |

## Conventions

- Version in the path; breaking changes go to `/api/v2` and get an ADR.
- Validate every request body and query with a schema; never trust the client.
- Types for request/response bodies live in `packages/shared` and are imported by both sides.
