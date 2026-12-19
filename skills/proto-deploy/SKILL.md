---
name: proto-deploy
description: Add deployment infrastructure to a project scaffolded by /proto (or any repo honouring the same container contract, meaning a single Dockerfile, env-only config, /health and /ready, and one-shot `npm run db:migrate`). Generates infra/ for Railway (railway.json, env checklist) or AWS (CDK stack with VPC, RDS Postgres, ECS Fargate behind an ALB, one-off migration task), writes or supersedes the deployment ADR, and updates infra/README.md. Use for /proto-deploy, or when the user asks to deploy, ship, host, or add infrastructure-as-code for a /proto app. Not for running the deploy itself.
argument-hint: "<railway|aws> [--apply]"
disable-model-invocation: true
---

# /proto-deploy: add infrastructure to a /proto app

The app already honours a deploy contract (see `infra/README.md` in the project). Your job is
to lay down the target-specific definition, keep the docs truthful, and stop short of
deploying unless `--apply` is given and the credentials are present.

## Steps

1. **Read the decisions.** `prototype.yaml` gives `app_name`, `deploy_target`, ports.
   `docs/adr/0006-*.md` tells you whether a target was already accepted. If the user's
   argument contradicts an accepted ADR, say so and write a superseding ADR rather than
   silently switching.
2. **Confirm the target** from `$ARGUMENTS` (`railway` or `aws`). If missing, ask once with
   AskUserQuestion using the trade-offs in `references/railway.md` and `references/aws.md`.
3. **Lay down `infra/<target>/`** from `assets/<target>/`, substituting `__APP_NAME__`,
   `__API_PORT__`, `__DB_NAME__`. Read the matching reference file first; it says what each
   file does and what the user must still provide (account, secrets, region).
4. **Docs.** If ADR 0006 is `proposed`/deferred: create a new ADR with `make adr title="Deploy
   to <Target>"`, fill it, and set 0006's status to `superseded by NNNN`. If 0006 already
   accepts this target: leave it. Update `infra/README.md` with the concrete steps for the
   target and bump `Last reviewed` in `docs/design/overview.md` if the container diagram
   changes (it does for AWS: ALB + RDS appear).
5. **Runbook.** Create `docs/runbooks/<target>.md` from the asset README (deploy, secrets to
   set, tear down) and link it from `docs/README.md`; this is the first entry in `runbooks/`,
   so add the folder now. Operational how-tos are runbooks, not ADRs.
6. **CI.** Add the deploy workflow stub from the assets (`deploy-<target>.yml`) only if the
   user wants CI deploys; otherwise mention it as a follow-up.
7. **Verify what can be verified here.** Railway: `railway.json` is valid JSON and the
   health path matches the API. AWS: `npm install` in `infra/aws-cdk` and `npx cdk synth`
   if the network allows; otherwise `tsc --noEmit`. Never run `cdk deploy` or
   `railway up` without `--apply` and an explicit confirmation.
8. **Report**: files added, ADR number, runbook path, the exact first-deploy commands, and the secrets the
   user must set (names only).

## Rules

- Secrets are set in the target's dashboard or CI secrets, never in the repo.
- Migrations run as a release/pre-deploy step, never at API startup.
- Keep the app untouched; if the target needs an app change (e.g. `PORT` env name), make the
  smallest one and note it.
