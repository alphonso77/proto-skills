# 0005. Local development runtime: __RUNTIME_LABEL__ as the primary path

status: accepted
date: __DATE__
deciders: project owner
supersedes:
superseded-by:

## Context

The project supports two ways to run locally: on the host with system Node and a
Postgres container, or fully in Docker. Supporting both is a maintenance cost, so one has
to be primary (documented first, tested first) and the other an escape hatch.

## Options considered

1. **Host runtime** – fastest feedback loop, native debugger, uses the Node you already manage with nvm; Postgres still comes from Docker so it matches production.
2. **Docker runtime** – one command, identical environment for everyone, but slower rebuilds and more friction for debugging.

## Decision

__RUNTIME_DECISION__

## Consequences

- Good: __RUNTIME_GOOD__
- Accepted cost: __RUNTIME_COST__
- Both paths share the same `compose.yaml`, `.env.example` and Makefile targets, so the secondary path stays cheap to keep working.
