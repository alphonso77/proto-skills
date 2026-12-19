# Handoff: getting the scaffold to where it will be developed

## Local session (user's own machine)

Nothing to hand off. End with the three commands for their runtime (see runtime-*.md).

## Cloud session (this container is not the user's machine)

The repository is the transport. Pick, in order of preference:

1. **New GitHub repository.** If the session offers a tool that lets the user create a
   repository (for example `offer_new_repository`), use it: the user creates the repo under
   their own account, then you add the remote and push. Otherwise, if `gh auth status`
   succeeds: `gh repo create <owner>/<app_name> --private --source . --push`. Say which one
   you used.
2. **Existing repository.** `git remote add origin <url>` and push a branch
   (`claude/proto-scaffold`) so the user reviews it as a PR, unless they asked for `main`.
3. **Attached machine (Remote Control).** If the user's Mac is attached and they chose this,
   run the clone and the runtime commands on the attached machine; it has their Docker and
   Node.
4. **Leave it.** Print where it is and how to fetch it.

Then print the commands for the Mac, filled in:

```bash
git clone <url> && cd <app_name>
nvm use && make install env
make db-up && make migrate && make dev      # host runtime
# or: make dev-docker                       # docker runtime
```

## What not to do

- Do not `scp`/`rsync` from the container to the user's machine. There is no inbound route
  and outbound hosts are allow-listed; even when it would work, a repo is a better handoff
  than a copied tree.
- Do not create a public repository unless asked; default private.
- Do not push to `main` of an existing repository unless the user said so.
