# 0002. One repository with npm workspaces

status: accepted
date: __DATE__
deciders: project owner
supersedes:
superseded-by:

## Context

The prototype has an API, a web client and types shared between them. It should be
possible to add more services later without restructuring.

## Options considered

1. **Separate repositories** – clean boundaries, but cross-cutting changes need coordinated PRs and shared types drift.
2. **Monorepo with npm workspaces** – one checkout, one lockfile, shared packages by name, no extra tooling.
3. **Monorepo with pnpm/Turborepo/Nx** – faster and more featureful, but more to learn and maintain for a prototype.

## Decision

npm workspaces (`apps/*`, `packages/*`). Upgrade to pnpm or a task runner when build times
or dependency hoisting become a real problem, not before.

## Consequences

- Good: `packages/shared` gives end-to-end types for free; one CI pipeline.
- Accepted cost: npm hoisting can surprise; Docker images must copy the whole workspace to install.
