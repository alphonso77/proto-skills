# Docker runtime: everything in containers

`make dev-docker` runs `docker compose --profile full up --build`: Postgres, the API image
(`apps/api/Dockerfile`) and the web image (`apps/web/Dockerfile`, nginx serving the Vite
build and proxying `/api` to the API service).

## Commands

```bash
make env                # compose reads API_PORT and WEB_PORT from .env for the host ports
make dev-docker         # build + run; web :5173 -> nginx :80, API :3000
make down               # stop everything, keep the pgdata volume
docker compose --profile full down -v   # also drop the database
```

Migrations are not run automatically by compose (keeping the image honest about what a
deploy must do). Run them once against the running Postgres:

```bash
DATABASE_URL=postgres://<db>:<db>@localhost:5432/<db> npm run db:migrate
# or inside the api container:
docker compose exec api node apps/api/dist/db/migrate.js
```

## What this runtime does not give you

Hot reload. The images are production-style builds. For an edit-refresh loop, use the host
runtime; this one is for parity checks, demoing, and contributors without Node on the host.
If the user wants hot reload in Docker, add a `compose.override.yaml` that mounts the source
and runs `npm run dev` in a `node:24-alpine` image; record the choice in an ADR because it
doubles the Docker surface to maintain.

## Failure modes

| Symptom                                        | Cause / fix                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `Cannot connect to the Docker daemon`          | Docker Desktop not running (or no daemon in this environment, common in cloud containers): fall back to host runtime or skip Step 6. |
| web shows "API: down"                          | nginx `API_UPSTREAM` points at `http://api:3000` by default; check the api container is healthy (`docker compose ps`). |
| `port is already allocated`                    | Something on 3000/5173/5432 on the host; change `API_PORT`/`WEB_PORT` in `.env`, or for Postgres the left side of its port mapping in `compose.yaml`. |
| Image build fails at `npm ci`                  | `package-lock.json` missing (first run without `npm install`) or out of date; run `npm install` on the host once and commit the lockfile. |
