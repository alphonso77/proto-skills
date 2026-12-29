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
__IF_MOBILE__
apps/mobile     Expo (React Native). Runs in Expo Go on a phone; same API, same shared types.
__END_IF__
packages/shared Types shared by API and web.
docs/           ADRs, design docs (see docs/README.md).
infra/          Deployment seams; populated by /proto-deploy.
scripts/        Repo tooling (ADR helper).
```

## Run it locally

Ports: API __API_PORT__, web __WEB_PORT__, Postgres __DB_PORT__. `make dev` checks the API and web
ports and `make db-up` checks the Postgres one, and they tell you what holds a busy port. Change
the API and web ports in `.env`; for Postgres, change `DATABASE_URL` in `.env` and the `postgres`
port mapping in `compose.yaml` together.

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

__IF_MOBILE__
### Mobile (Expo Go on your phone)

Install Expo Go from the App Store or Play Store (the store version always matches a freshly
scaffolded project's Expo SDK). Phone and Mac on the same Wi-Fi. With the API running
(`make dev` in another terminal):

```bash
make mobile             # prints the API URL the phone will use, then a QR code; scan it in Expo Go
```

`make mobile` sets `EXPO_PUBLIC_API_URL` to this Mac's LAN address. When the phone cannot
reach it (different network), run `ngrok http __API_PORT__` and start with
`EXPO_PUBLIC_API_URL=https://<id>.ngrok-free.app make mobile`. The tunnel exposes the
unauthenticated API while it runs. Changing the URL needs a Metro restart.

Troubleshooting:

- A change does not show on the phone: reload first (press `r` in the Metro terminal, or shake
  the phone and choose Reload). Fast Refresh occasionally stalls; it is not a latency bug.
- "You're signed in to Expo CLI but not to Expo Go": sign in to both with the same account, or
  to neither. Expo Go development needs no account.
- Expo Go says the project's SDK is unsupported: update Expo Go from the store.
- The phone shows "EXPO_PUBLIC_API_URL is not set": start Metro with `make mobile`, not `expo start`.
- Expo packages move together: bump them with `npx expo install --fix` in `apps/mobile`, never
  one at a time (Dependabot is told to leave them alone).

__END_IF__
## Quality gates

`make check` runs Biome (lint + format), TypeScript and Vitest. CI runs the same against a
real Postgres (`.github/workflows/ci.yml`).

## Deploying

The API ships as a single container (`apps/api/Dockerfile`), reads all config from the
environment, exposes `/health` and `/ready`, and runs migrations with `npm run db:migrate`.
That contract is what makes Railway, AWS or anything else a thin layer on top. Run
`/proto-deploy <target>` to add it, or see `infra/README.md`.

## Changing things

The placeholder entity is `__ENTITY__` (`apps/api/src/__ENTITY__/`, mirrored in web and shared types). Replace it with the first real domain object; keep the pattern.

- New table: edit `apps/api/src/db/schema.ts`, run `npm run db:generate`, commit the migration.
- New decision: `make adr title="..."` then fill in the file it creates.
- New service: add a workspace under `apps/` or `packages/` and wire it in `package.json`.
