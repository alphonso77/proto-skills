# Documentation

Docs are code: they live in the repo, change in the same pull request as the code they
describe, and their history is the git log.

| Folder                          | What goes there                                                              | Lifecycle                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [`adr/`](adr/README.md)         | Architecture Decision Records: one decision per file, numbered.              | Immutable once accepted; superseded, never rewritten.                                    |
| [`design/`](design/overview.md) | The living design: system overview, data model, API, cross-cutting concerns. | Edited in place; each doc carries a `Last reviewed` date and links the ADRs it rests on. |

Conventions:

- **A decision goes in an ADR, the resulting shape goes in a design doc.** The design doc
  says _what is_; the ADR says _why it became so_. Link from design to ADR by number.
- **Keep ADRs short.** Context, decision, consequences. If you are writing more than a
  page, you are writing a design doc; put it in `design/` and have the ADR point at it.
- **Supersede, don't edit.** When a decision changes, write a new ADR and set the old
  one's status to `superseded by NNNN`.
- **Diagrams as text.** Mermaid in Markdown so diffs are reviewable. C4 context and
  container views are enough for a prototype.
- **Add folders when there is content for them**, not before. Likely next: `runbooks/`
  (operational how-tos) and `how-to/` (developer guides), following the
  [Diátaxis](https://diataxis.fr/) split.

Helpers: `make adr title="..."` creates a numbered ADR; `npm run adr index` regenerates
the ADR index.
