# Host runtime: system Node, Postgres in Docker

The default. `make dev` runs the API (`tsx watch`) and web (Vite) with the Node on the
host; Postgres runs as the single service in `compose.yaml` via `make db-up`.

## Commands

```bash
nvm use                 # .nvmrc -> 24
make install env        # npm install; copy .env.example -> .env
make db-up              # docker compose up -d postgres
make migrate            # npm run db:migrate (reads ../../.env)
make dev                # API :3000, web :5173 (Vite proxies /api to the API)
make check              # lint + typecheck + test (what CI runs)
```

## Without Docker at all

Point `DATABASE_URL` in `.env` at any Postgres the user already runs (Postgres.app, Homebrew,
a remote dev DB) and skip `make db-up`. Create the role and database to match the URL:

```sql
CREATE ROLE <db_name> WITH LOGIN PASSWORD '<db_name>';
CREATE DATABASE <db_name> OWNER <db_name>;
```

## Failure modes you will meet

| Symptom                                           | Cause / fix                                                          |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| `Invalid configuration: DATABASE_URL: Required`   | No `.env`; `make env`. Scripts load `../../.env` via `--env-file-if-exists`. |
| `ECONNREFUSED 127.0.0.1:<db port>`                | Postgres not up: `make db-up`. |
| `make db-up` stops with "port 5432 is held by ..." | A host Postgres or another project's container owns the port. To use that Postgres, skip `make db-up` (see "Without Docker at all"; `make dev` does not check this port). Otherwise stop it, or change the port in `DATABASE_URL` and the left side of the `postgres` port mapping in `compose.yaml`. |
| `/ready` returns 503                              | DB unreachable or migrations not applied; `make migrate`.            |
| `relation "<entity>" does not exist` right after `make migrate` | The database was used by an earlier scaffold (same migration id, different entity), so the migrator skipped it. Drop it: `docker compose down -v`, then `make db-up && make migrate`. |
| Vite shows the UI but items fail                  | API not running. The Vite proxy follows `API_PORT` in `.env`; restart `make dev` after changing it. |
| `tsx: command not found`                          | `npm install` did not run at the root; workspaces install from the root. |
| Tests print "items (needs DATABASE_URL)" skipped  | Expected without a DB; CI runs them against a Postgres service.     |

## Why this is the default

Reload time and a native debugger matter every minute to a solo engineer. Parity with
production is handled by CI (container) and by the Docker runtime being one command away.
