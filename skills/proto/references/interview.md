# Interview question bank

Ask only what Step 0 and Step 1 of SKILL.md left unanswered. Batch into one
AskUserQuestion call (max four questions per call), default pre-selected, trade-off in each
option's description. The point of each default is written down so you can defend it or
drop it when the user's context says otherwise.

## Q1. API framework (`framework`)

> Which Node framework for the API?

| Option (label)        | Description to show                                                                 |
| --------------------- | ----------------------------------------------------------------------------------- |
| Fastify (Recommended) | Schema validation, pino logging and request ids built in; faster; plugin encapsulation. Smaller hiring pool. |
| Express 5             | What most engineers already know; largest middleware ecosystem. Validation/logging bolted on (zod, pino). |

Default Fastify because the prototype's stated goals (security, observability, extensibility)
are things Fastify does out of the box. Pick Express when the user says the team knows
Express, or when they will lean on Express-only middleware.

## Q2. Primary local runtime (`runtime`)

> How should local development run by default? Both stay supported; this picks what the README leads with and what `make dev` means.

| Option                          | Description                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| Host Node + Postgres in Docker (Recommended) | Fastest reloads, native debugger; Node pinned via .nvmrc; `make db-up` for Postgres. |
| Everything in Docker            | One command, identical env for everyone, matches the deploy image. Slower rebuilds, debugging through a container. |

Default host because a solo engineer iterating fast feels the reload speed every minute and
the parity risk is covered by CI running in a container. Pick Docker when several people
with different machines will contribute, or when the user says they do not want Node on the
host.

## Q3. Deployment target (`deploy_target`)

> Where will this deploy first? Only decides ADR 0006 and what /proto-deploy will generate; the container contract is the same either way.

| Option                 | Description                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| Undecided (Recommended) | Keep the contract (container, env config, health, one-shot migrations); decide with the first real user. ADR 0006 stays "proposed". |
| Railway                | Fastest path to a URL with managed Postgres; small `railway.json`; least control.       |
| AWS                    | ECS Fargate + RDS via CDK in `infra/`; full control; most to operate.                    |

Default undecided because committing to a vendor before there is a user is the classic
premature decision, and the template is built so deferring costs nothing. Pick Railway when
the user wants a demo URL this week; AWS when they say compliance, VPC, or existing AWS
account.

## Q4. Handoff (cloud sessions only)

> This session runs in a cloud container. How should the repo reach your machine?

| Option                                   | Description                                                            |
| ---------------------------------------- | ---------------------------------------------------------------------- |
| Create a GitHub repo and push (Recommended) | New private repo, push `main`, you clone it. Needs `gh` auth or the session's repo tooling. |
| Push to an existing repo                 | Give the `owner/name`; pushes a branch there.                          |
| Run it on my attached machine            | If your Mac is attached via Remote Control, clone and start it there.  |
| Just leave it here                       | I will fetch it myself later.                                          |

Skip this question entirely in a local session.

## Q4b. Phone app (`mobile`)

> Include an iPhone/Android app? It runs in Expo Go on your phone: no Xcode, no Apple account.

| Option                | Description                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| No (Recommended)      | Web only. Add later by re-running with --mobile expo in a fresh checkout, or by hand.             |
| Yes, Expo             | Adds apps/mobile sharing the API and types, plus live updates (server-sent events) on all clients. |

Default no, because a phone client is a second UI to keep in step and most prototypes do not
need it on day one. Pick yes when the user mentions a phone, field use, "on site", or React
Native. Yes turns `live_updates` on; mention that and only ask about it separately if the
user objects.

## Entity name (`entity`, never a multiple-choice question)

The placeholder domain object is `items` unless the conversation already names one. If the
user said "vendors", "notes", "tickets", pass `--entity vendors` and say so; do not ask.
Lowercase plural; the scaffold derives singular and PascalCase forms (vendors -> vendor,
Vendor; entries -> entry).

## Q5. Port clash (only when `--probe-ports` found one)

> Port 5432 is in use on this machine (postgres, pid 812). Which should the project use?

| Option                     | Description                                                           |
| -------------------------- | --------------------------------------------------------------------- |
| Use 5433 (Recommended)     | Scaffold with `--db-port 5433`; `.env`, compose and README all agree. |
| I'll free the port         | Stop or uninstall the other Postgres; keep the default 5432.          |

Same shape for 3000 and 5173. The recommended option is the free port, because changing a
number in `prototype.yaml` is reversible and stopping someone's database is not.

## Free-text answers (ask in chat, one line each)

- `app_name` when the directory does not supply one: "What should the app be called? (lowercase, hyphens)".
- `purpose`: "One sentence: what is this for and who uses it?" It becomes the README lede and the design overview's Purpose paragraph. If the user already described the app in conversation, write the sentence yourself and show it rather than asking.

## Things not to ask

Node version (22, pinned), package manager (npm workspaces), ORM (Drizzle), linter (Biome),
test runner (Vitest), ports (3000 API, 5173 web, 8081 Metro), live updates when mobile is on. These have a default and an escape hatch:
change them in the generated project and record an ADR. Asking about them turns a
three-question interview into a ten-question form.
