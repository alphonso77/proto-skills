# 0001. Record architecture decisions

status: accepted
date: __DATE__
deciders: project owner
supersedes:
superseded-by:

## Context

This prototype is expected to grow into a deployable, maintained system. The reasoning
behind early choices is lost fastest and costs most to rediscover.

## Options considered

1. **Nothing / commit messages** – zero overhead, but decisions scatter and lose context.
2. **A single DESIGN.md** – easy to start, becomes a rewrite-in-place document with no history of _why_.
3. **Architecture Decision Records** (Nygard, 2011; MADR template) – one file per decision, numbered, immutable, superseded explicitly.

## Decision

Use ADRs in `docs/adr/`, lightweight MADR-style template (`template.md`), created with
`make adr title="..."`. Design documents in `docs/design/` describe the current shape
and link back to the ADRs that produced it.

## Consequences

- Good: a traceable chain of decisions in git; new contributors can read the history in order.
- Accepted cost: a small ritual on every significant choice.
- Follow-up: review `docs/design/overview.md` whenever an ADR is accepted.
