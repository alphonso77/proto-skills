# docs/ conventions and why they are set this way

The generated repo ships `docs/README.md` (conventions), `docs/adr/` and `docs/design/`.
This file explains the reasoning so you can apply it when you write or amend docs during a
run, and defend it if the user asks.

## Why `docs/adr` + `docs/design` is a sound split

- **ADRs are a point-in-time record; design docs are the current shape.** Mixing them in one
  document produces a file that is rewritten in place and loses *why*. Keeping them apart
  gives a stable history (ADRs) and a readable present (design). Michael Nygard's 2011
  pattern and the MADR template both assume exactly this separation.
- **`docs/adr` is the dominant community location** (MADR 3 itself defaults to
  `docs/decisions`, adr-tools to `doc/adr`). The template adds a `.adr-dir` file pointing at
  `docs/adr` so adr-tools users can work on the same folder. If the user prefers
  `docs/decisions`, rename the folder, update `.adr-dir` and the Makefile target; nothing
  else depends on the name.
- **History is the git log plus the status chain.** ADRs are numbered, immutable once
  accepted, and superseded explicitly (`superseded-by: 0012`). That is the "easily traceable
  history" without any extra tooling: `git log -- docs/adr` and the generated index.
- **Design docs carry `Last reviewed:` and `Rests on:` lines.** The date tells a reader how
  stale the doc may be; the ADR links tell them where the reasoning lives. Reviewing a
  design doc means bumping the date even if nothing changed.
- **Diagrams as Mermaid text** so they diff in PRs. C4 context + container is enough.
- **Add folders when content exists.** `runbooks/` (operations) and `how-to/` (developer
  guides) are the likely next ones, following the Diátaxis split (tutorials, how-to,
  reference, explanation). Starting with empty folders trains people to ignore them.

## Writing an ADR well (for `make adr` or /proto-adr)

- Title is the decision, in the imperative or as a noun phrase: "Use Fastify for the API",
  not "API framework discussion".
- Context states the forces, not the answer. If the context already contains the decision,
  rewrite it.
- Options: two to four, one line each with the trade-off that matters. Fewer than two means
  it was not a decision.
- Decision: what, plus the one or two reasons that actually tipped it.
- Consequences: good, accepted cost, follow-ups. Follow-ups often become the next ADR.
- Status flow: `proposed` -> `accepted` (or `rejected`) -> `superseded by NNNN` /
  `deprecated`. Never delete an ADR.
- Under a page. Longer means it is a design doc; write that in `docs/design/` and have the
  ADR point to it.

## Keeping docs honest during a run

- When you change a default the template chose, write the ADR in the same commit.
- When you add an entity or endpoint, touch `docs/design/data-model.md` or `api.md` and bump
  `Last reviewed`.
- The ADR index (`docs/adr/README.md`) is generated: run `npm run adr index` after adding
  one by hand.
