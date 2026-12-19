---
name: proto
description: Scaffold a production-minded full-stack prototype as an npm-workspaces monorepo. Node API (Fastify or Express) with Postgres via Drizzle and SQL migrations, React + Vite front end, shared types, docs/adr and docs/design seeded with the decisions made, host and Docker dev runtimes, CI, security baseline, and a container contract that makes Railway or AWS a thin layer later. Use for /proto, or whenever the user wants to start, bootstrap or scaffold a new full-stack app, API + React prototype, or project skeleton that must stay extensible, deployable and maintainable. Not for adding features to an existing codebase.
argument-hint: "[app-name] [--framework fastify|express] [--runtime host|docker] [--deploy railway|aws|undecided] [--purpose \"...\"] [--out dir] [--yes]"
disable-model-invocation: true
---

# /proto: scaffold a full-stack prototype you can keep

You are producing a repository an engineer will extend, deploy, secure and maintain, not a
throwaway demo. Everything deterministic (file tree, configs, Dockerfiles, migrations, seed
ADRs) comes from the bundled template via `scripts/scaffold.mjs`. Your job is the judgment
around it: find out what the engineer wants, run the scaffold, prove it works, write the
parts only a human conversation can supply, and get the result onto the machine where it
will be developed.

What comes out, in one line: `apps/api` (Fastify or Express, TypeScript, Drizzle + pg, zod
config, helmet/CORS/rate-limit, pino, `/health` + `/ready`, list/create/delete for a
placeholder entity), `apps/web` (React 19 + Vite, typed API client), optionally `apps/mobile`
(Expo, run in Expo Go) with live updates over server-sent events, `packages/shared` (types),
`docs/adr` + `docs/design` (pre-filled), `compose.yaml` + Makefile for both runtimes, GitHub
Actions CI with Postgres, Dependabot, Biome, Vitest, `prototype.yaml` recording the answers.
Details of each piece and where the extension seams are: `references/stack.md`; the phone
and streaming specifics, with their gotchas: `references/mobile.md`.

## Step 0: read the arguments before asking anything

`$ARGUMENTS` may carry everything. Map it onto these answers:

| Answer          | Flag                  | Values                      | Default     |
| --------------- | --------------------- | --------------------------- | ----------- |
| `app_name`      | first bare word       | `^[a-z][a-z0-9-]*$`         | cwd basename if cwd is empty, else ask |
| `framework`     | `--framework`         | `fastify`, `express`        | `fastify`   |
| `runtime`       | `--runtime`           | `host`, `docker`            | `host`      |
| `deploy_target` | `--deploy`            | `railway`, `aws`, `undecided` | `undecided` |
| `purpose`       | `--purpose "..."`     | one sentence                | ask         |
| output dir      | `--out`               | path                        | `./<app_name>` (or cwd when empty and named after it) |
| `mobile`        | `--mobile`            | `none`, `expo`              | `none`; `expo` adds `apps/mobile` (Expo Go on a phone) |
| `live_updates`  | `--live-updates`      | `none`, `sse`               | `sse` when mobile is on, else `none` |
| `entity`        | `--entity`            | lowercase plural noun       | `items`; names the placeholder domain object everywhere |
| ports           | `--api-port`, `--web-port`, `--db-port`, `--metro-port` | numbers | 3000, 5173, 5432, 8081 (or next free, see Step 1) |
| `--yes`         |                       | accept defaults for anything not given; skip the interview |

Every interview question has a flag. That is deliberate: the interview is the fallback for
missing answers, never a toll gate. A user who typed `/proto shop-api --framework express
--yes` has told you everything and should see no questions.

## Step 1: look before you ask

Check the working directory first so you do not ask what the filesystem already answers:

- **Empty or only `.git`**: scaffold in place; propose the directory name as `app_name`.
- **Has `package.json`, `src/`, or other project files**: this skill scaffolds new projects.
  Say so, and offer `--out <sibling-dir>`. Do not scaffold into an existing project.
- **Is this a cloud session?** If there is no user machine attached and the working tree is
  a fresh clone or empty container, the result will need a handoff (Step 7). Note it now so
  you can ask the handoff question in the same interview.
- **Tooling**: note whether `docker info` succeeds and whether a Postgres is reachable. That
  decides how much of the verification in Step 4 can run here.
- **Node**: `node -v` should match the major the template pins (22). A different Node still
  works but re-resolves the lockfile with a different npm; say so in the report if it differs.
- **Ports**: run `node "<this skill dir>/scripts/scaffold.mjs" --probe-ports` (checks 3000,
  5173, 5432 and 8081 for Metro). A busy port is the single most common first-run failure, usually a host
  Postgres on 5432. If one is busy: with `--yes`, pick the next free port, pass it as
  `--api-port`/`--web-port`/`--db-port`, and say so in the report; otherwise fold it into the
  interview as one question whose options are "use <free port>" (recommended) or "I'll free
  the port". The generated Makefile re-checks ports before `make dev` and names the process
  holding one, so a later clash is self-explaining.

## Step 2: interview, briefly

Ask only for answers still missing after Steps 0 and 1. Use one AskUserQuestion call (up to
four questions) with the default pre-selected, then at most one follow-up. The question bank,
option wording, defaults and the reasoning behind each default are in
`references/interview.md`; read it before asking so the options carry their trade-offs.
`purpose` is free text: ask it in chat in one line if no flag gave it. Ask about a phone app
only when nothing in the conversation rules it out; the default is no. If the user named the
thing the app manages ("vendors", "notes"), pass it as `--entity` instead of asking. Six questions is the
ceiling before this starts to feel like a tax; the typical run asks three.

Do not ask about things the template already decides well (Node 22, npm workspaces, Drizzle,
Biome, Vitest, ports 3000/5173). If the user wants those changed, scaffold first, then change
them in the project and record an ADR; that keeps the template deterministic.

## Step 3: scaffold

```bash
node "<this skill dir>/scripts/scaffold.mjs" --out <dir> --app-name <name> \
  --framework <fastify|express> --runtime <host|docker> --deploy <railway|aws|undecided> \
  --mobile <none|expo> --entity <plural-noun> --purpose "<sentence>"
```

The script refuses a non-empty directory unless `--force` is given, rejects unknown flags,
and prints the answers it used. It writes `prototype.yaml` into the result; a later
`--from prototype.yaml` reproduces the same tree, which is how re-runs stay non-interactive.
Then `cd` into the result and `git init` if it is not already a repository.

## Step 4: prove it works

Run the bundled verifier from the project root. It does exactly what CI does, plus a smoke
test of the built API:

```bash
bash "<this skill dir>/scripts/verify.sh"                       # no DB: DB-backed tests skip
DATABASE_URL=postgres://<db>:<db>@localhost:5432/<db> bash "<this skill dir>/scripts/verify.sh"
```

If Docker works here, run `docker compose up -d postgres` first and pass the `DATABASE_URL`
from `.env.example` so migrations and the DB tests run too. If neither Docker nor Postgres is
available, run the no-DB form and say plainly in the report that DB-backed tests were skipped
and will run in CI.

The script prints one line per step and ends with a `verify summary` block: step results,
vitest totals, ADR statuses, and the path of the full log (`.proto-verify.log`). The steps
are: node version, install, lint, typecheck, migrate, tests, schema drift, build, `/health`
smoke, a create/delete/404 round trip, the SSE stream when live updates are on, a Metro
bundle export when mobile is on, and the docs placeholder check. Read that
block, not the log, and carry its numbers into your report. Do not pipe the script through
`tail` or `head`; it is already terse, and it owns the API process it starts so it exits
cleanly.

When something fails, fix it in the project, re-run, and mention the fix in the report. Do
not edit the skill's templates from inside a run; note the defect for the skill's maintainer
instead.

## Step 5: finish the docs a script cannot write

The seed ADRs 0001-0006 are already filled from the answers; the verify summary's
`adr status` line confirms them (0006 is `proposed` when the target is undecided, `accepted`
otherwise). What needs a human sentence:

- `docs/design/overview.md`: the Purpose paragraph came from `purpose`. Read it back and
  tighten it if the user said more in conversation.
- `docs/design/overview.md`, Open questions: add anything the user raised that was deferred
  (auth, jobs, multi-tenancy). Each one is a future ADR.
- If the user made any choice beyond the interview (say, pnpm or a different port), record it
  with `make adr title="..."` and fill the file in. Conventions and why they are set this way:
  `references/docs-conventions.md`.

Then make the initial commit: `chore: scaffold <app_name> with /proto` and list the
decisions in the body.

## Step 6: run it, if you can

With the `host` runtime and Docker available: `make db-up && make migrate && make dev`, hit
`/health` and `/api/v1/<entity>`, stop it. Run `make dev` in its own process group and kill
the group when done: `npm run dev` spawns `tsx watch`, which respawns the API if only the
visible child is killed, and the user's own `make dev` then fails with `EADDRINUSE`. After
stopping, confirm with `lsof -iTCP:<api port> -sTCP:LISTEN` that the port is free. Never
background `make dev` and walk away. Do not run `make mobile`: it is interactive (a QR code)
and the phone test belongs to the user. With `docker`: `make dev-docker`. If neither is
possible here (typical in a cloud container), skip this and say so; Step 4 already built and
smoke-tested the API. Runtime specifics and the usual failure modes are in
`references/runtime-host.md` and `references/runtime-docker.md`.

## Step 7: handoff

If the user is on their own machine, you are done: print the three commands that start the
stack. If this is a cloud session, the repo has to reach the machine where it will be
developed. Follow `references/handoff.md`: push to GitHub (new or existing repository) and
give the clone-and-run commands, or, when the user's machine is attached, run those commands
there. Never try to copy files to the user's machine over SSH from a cloud container; there
is no route in, and the repo is the right transport anyway.

## Report

End with a short report the user can act on without scrolling back:

```
Scaffolded <app_name> at <path>
  framework <x>   runtime <y>   deploy <z>
Verified: lint, typecheck, tests <totals from verify summary> (<DB tests ran | skipped: no Postgres here>), build, /health smoke
Docs: 6 ADRs (0006 <status from verify summary>), design/overview.md purpose filled
Ports: <defaults | changed: db 5433 because 5432 is held by postgres (pid ...)>
Phone (when mobile=expo): Expo SDK <from apps/mobile/package.json>; update Expo Go from the store; phone on the same Wi-Fi; `make mobile` prints the URL and QR code
Next:
  1. <clone/run commands>
  2. Replace the `<entity>` placeholder with your first real entity (schema -> db:generate -> service -> route -> UI)
  3. /proto-deploy <target> when you want infra; /proto-adr to record the next decision
```

## Standing rules for this skill

- Prefer a default with an escape hatch over a menu. The template picks one of everything.
- Business logic stays framework-free (`apps/api/src/<domain>/service.ts`); routes are thin.
- Secrets never enter the repo; `.env` is ignored, `.env.example` is the contract.
- Decisions go in ADRs, shape goes in design docs. If you change one, touch the other.
