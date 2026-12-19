# 0003. API framework: __FRAMEWORK_TITLE__

status: accepted
date: __DATE__
deciders: project owner
supersedes:
superseded-by:

## Context

The API needs a Node HTTP framework that is well known, maintained, and does not fight a
later move to a larger system.

## Options considered

1. **Express** – the most widely known; huge middleware ecosystem; minimal built-in structure, no native schema validation.
2. **Fastify** – schema-first, faster, built-in logging (pino) and plugin encapsulation; smaller hiring pool.
3. **NestJS** – full framework with DI; more structure than a prototype needs.

## Decision

__FRAMEWORK_DECISION__

## Consequences

- Good: __FRAMEWORK_GOOD__
- Accepted cost: __FRAMEWORK_COST__
- The business logic lives in framework-free modules (`apps/api/src/__ENTITY__/service.ts`), so swapping frameworks later touches only `app.ts`.
