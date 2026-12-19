# 0006. Deployment target: __DEPLOY_TARGET_TITLE__

status: __DEPLOY_STATUS__
date: __DATE__
deciders: project owner
supersedes:
superseded-by:

## Context

The prototype should be deployable without a rewrite. The API is packaged as a single
container that reads configuration from the environment, exposes health endpoints and runs
migrations as a one-shot command, so the target decides cost, operations burden and how
much infrastructure-as-code is needed.

## Options considered

1. **Railway** – deploy from the repo with a small `railway.json`; managed Postgres; minimal IaC; least control.
2. **AWS (ECS Fargate + RDS via CDK or Terraform)** – full control and a path to anything; more IaC and more to operate.
3. **Defer** – keep the contract, decide when there is a user.

## Decision

__DEPLOY_DECISION__

## Consequences

- __DEPLOY_CONSEQUENCES__
- Whatever the target, `infra/` holds its definition and `/proto-deploy` can generate the starting point.
