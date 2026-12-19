---
name: proto-adr
description: Record an architecture decision as a numbered ADR in docs/adr using the project's template and helper (scripts/adr.mjs or `make adr`), with context, options, decision and consequences, and mark any superseded ADR. Use whenever the user decides something architectural ("let's go with X", "we'll use Y for Z", "record this decision", "write an ADR"), asks to supersede or revisit a past decision, or when you are about to change a default that a /proto-scaffolded project recorded in docs/adr. Also use to regenerate the ADR index.
argument-hint: "[\"Title of the decision\"] [--supersedes NNNN]"
---

# /proto-adr: record a decision

A decision that is not written down gets re-litigated. This skill turns a decision made in
conversation into a short, numbered record in `docs/adr/`, in the same shape as the rest of
the project's ADRs, so the history stays traceable.

## Steps

1. **Find the ADR folder.** `docs/adr/` with a `template.md` (a /proto project) is the normal
   case; `.adr-dir` may point elsewhere. If the repo has no ADRs at all, create `docs/adr/`,
   copy the template from the bottom of this file as `template.md`, and start at 0001 with
   "Record architecture decisions".
2. **Gather the four parts** from the conversation before asking anything: context (the
   forces), the options actually considered (two to four), the decision and its deciding
   reasons, the consequences (good, accepted cost, follow-ups). Ask only for what is missing,
   in one short AskUserQuestion or one chat line. Never ask the user to restate something
   they already said.
3. **Create the file.** Prefer the project's helper so numbering stays consistent:
   `node scripts/adr.mjs new "<Title>"` (or `make adr title="<Title>"`). Without a helper,
   number it `max + 1`, four digits, slug from the title. Fill every section; delete
   nothing from the template except placeholder prose.
4. **Status.** `accepted` if the user has decided; `proposed` if they are still weighing
   it. If `--supersedes NNNN` was given or the conversation makes it clear, set
   `supersedes: NNNN` here and edit the old ADR's `status:` to `superseded by <new>` and
   its `superseded-by:` field. That is the only edit ever made to an accepted ADR.
5. **Touch the design doc that changes shape** because of this decision (`docs/design/*.md`):
   update the relevant section and its `Last reviewed:` line. If none changes, say so.
6. **Regenerate the index** (`node scripts/adr.mjs index`) if the helper exists.
7. **Report** the file path, number, status, and what was superseded or updated, in three
   lines.

## Writing guidance

- Title = the decision ("Use GitHub OAuth for sign-in"), not the topic ("Authentication").
- Context describes the forces and must not contain the decision.
- Options with one honest trade-off each. One option is not a decision.
- Under a page. Anything longer is a design doc; write it in `docs/design/` and link it.
- The deciding reason is usually one sentence; resist listing every benefit.

## Template (for repos without one)

```markdown
# NNNN. Title

status: proposed
date: YYYY-MM-DD
deciders: 
supersedes: 
superseded-by: 

## Context

## Options considered

1. **Option A** – what it is; main trade-off.
2. **Option B** – ...

## Decision

## Consequences

- Good:
- Bad / accepted cost:
- Follow-ups:
```
