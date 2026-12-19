# proto-skills

Three Claude Code skills for engineers who prototype with the whole lifecycle in mind:
deployment, security, extensibility, maintenance, scalability, and documentation from the
first commit.

| Skill            | Invoke            | What it does                                                                                     |
| ---------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| `proto`          | `/proto`          | Interview (or flags), then scaffold a Node + Postgres + React monorepo with `docs/adr`, `docs/design`, both dev runtimes, CI, security baseline, and a deploy-ready container contract. Optional Expo phone app (`--mobile expo`) with live updates over server-sent events, and a named placeholder entity (`--entity`). Verifies the result. |
| `proto-deploy`   | `/proto-deploy`   | Adds `infra/` for Railway (`railway.json`) or AWS (CDK: VPC, RDS, Fargate, ALB, migration task) and the matching ADR. |
| `proto-adr`      | `/proto-adr`      | Records a decision as a numbered ADR, supersedes the old one, updates the design doc and index.   |

`proto` and `proto-deploy` are slash-only (`disable-model-invocation: true`) because they
write many files. `proto-adr` can also trigger on its own when you make a decision in
conversation.

## Install

**One command, user scope (your machine):**

```bash
curl -fsSL https://raw.githubusercontent.com/alphonso77/proto-skills/v0.2.0/install.sh | bash
```

Copies the three skills into `~/.claude/skills/`. The script and the files it downloads are
pinned to the same release tag; `PROTO_SKILLS_REF=main` overrides for the latest commit.
Re-run to update, `--uninstall` to remove.

**Cross-agent, from the skills ecosystem CLI** (Claude Code, Codex, Cursor and others):

```bash
npx skills add alphonso77/proto-skills#v0.2.0     # interactive; add -g for user scope, -y for CI
```

**As a Claude Code plugin** (namespaced as `/proto-skills:proto`):

```
/plugin marketplace add alphonso77/proto-skills
/plugin install proto-skills@proto-skills
```

**Project scope** (so cloud sessions and teammates get it from the repo):

```bash
./install.sh --project      # -> .claude/skills/ ; commit it
```

Cloud sessions do not read `~/.claude/skills` on your laptop. Use project scope, or enable
the skill on your claude.ai account, for `/proto` to be available in a cloud session.

## Use

```
/proto                                         # interview, then scaffold into ./<name>
/proto shop --framework express --runtime docker --deploy railway --purpose "Orders for the shop team" --yes
/proto field-app --mobile expo --entity visits --yes     # adds apps/mobile (Expo Go) + SSE live updates
/proto-deploy aws
/proto-adr "Use GitHub OAuth for sign-in" --supersedes 0007
```

What `/proto` produces, in short: `apps/api` (Fastify or Express, TypeScript, Drizzle + pg,
zod-validated config, helmet/CORS/rate limit, pino, `/health` + `/ready`, list/create/delete
for a placeholder entity you name), `apps/web` (React 19 + Vite, typed client), optionally
`apps/mobile` (Expo, runs in Expo Go on your phone, `make mobile` works out the LAN URL) with
server-sent events so every client refetches when anything changes, `packages/shared` (types),
`docs/adr` with six to eight pre-filled decisions and `docs/design` (C4 overview, data model,
API), `compose.yaml` and a Makefile for host and Docker runtimes, GitHub Actions CI against
real Postgres, Dependabot, Biome, Vitest, and a `prototype.yaml` recording the answers so a
re-run needs no interview. `verify.sh` proves it: lint, types, migrations, tests (including a
real-socket SSE test), schema drift, build, a `/health` smoke, a create/delete round trip, the
stream, and a Metro bundle export.

## Design notes

- **Hub + satellites, not a skill family.** The scaffold questions are correlated, so one
  skill with per-variant reference files (Anthropic's "domain-specific organization"
  pattern) beats several sibling skills competing for the skill listing budget. Deploy and
  ADR writing happen at different times with different side effects, so they are separate.
- **Interview is the fallback, flags are the fast path.** Every question has a flag;
  `--yes` accepts defaults. Same rule as `create-next-app` and Yeoman generators.
- **Deterministic parts are a script.** `skills/proto/scripts/scaffold.mjs` renders
  `skills/proto/assets/templates`; Claude supplies judgment, verification and prose.
- **Docs as code.** `docs/adr` (immutable, numbered, superseded explicitly) and
  `docs/design` (living, `Last reviewed`, links to ADRs). `.adr-dir` keeps adr-tools happy.

## Repository layout

```
skills/proto/            SKILL.md, references/, scripts/{scaffold.mjs,verify.sh}, assets/templates/, evals/
skills/proto-deploy/     SKILL.md, references/{railway,aws}.md, assets/{railway,aws-cdk}/
skills/proto-adr/        SKILL.md
.claude-plugin/          plugin.json, marketplace.json
install.sh
```

## Releasing

Installs are pinned to a tag so a half-finished change on `main` never reaches a user. To cut
a release:

1. Bump the version in `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and
   the `REF` default in `install.sh`.
2. Update the tag in the two install lines above (`curl ...` and `npx skills add ...#tag`).
3. Commit, then `git tag -a vX.Y.Z -m "..." && git push origin main vX.Y.Z`.
4. Optionally `gh release create vX.Y.Z --generate-notes`.

## Developing the skills

- Render a template without Claude: `node skills/proto/scripts/scaffold.mjs --out /tmp/x --app-name x` (add `--mobile expo`, `--entity notes`, `--framework express` to cover the variants).
- Template mechanics: `__VAR__` placeholders, `__IF_LIVE__`/`__IF_MOBILE__` ... `__END_IF__` line blocks, `apps/api/__variants__/<framework>` and `__features__/<name>` overlays, `__ADR__` in a file name for the next ADR number. Markdown is excluded from Biome because it rewrites `__X__` as bold.
- Verify a render: `bash skills/proto/scripts/verify.sh` inside it (set `DATABASE_URL` for DB tests).
- Test cases live in `skills/*/evals/`; run them with `claude plugin eval skills/proto --allow-tools Write,Edit,Bash`
  or through the skill-creator loop.

MIT.
