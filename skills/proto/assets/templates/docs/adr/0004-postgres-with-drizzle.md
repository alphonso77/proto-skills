# 0004. Postgres with Drizzle ORM and SQL migrations

status: accepted
date: __DATE__
deciders: project owner
supersedes:
superseded-by:

## Context

The prototype needs relational storage that survives into production and a migration
story that works both for local development and for a deploy pipeline.

## Options considered

1. **Raw `pg` + hand-written SQL migrations** – no magic, but no types and a home-grown runner.
2. **Prisma** – excellent DX, but a separate schema language, a generated client and a heavier runtime.
3. **Drizzle ORM + drizzle-kit** – TypeScript-native schema, generates plain SQL migrations you can read and commit, thin runtime over `pg`.

## Decision

Drizzle ORM over `pg`. Schema in `apps/api/src/db/schema.ts`; `npm run db:generate` writes
SQL migrations to `apps/api/drizzle/`; `npm run db:migrate` applies them and is the
one-shot command deploy targets run.

## Consequences

- Good: migrations are reviewable SQL in git; types flow from schema to API to web.
- Accepted cost: Drizzle is younger than Prisma; some advanced relations are more manual.
