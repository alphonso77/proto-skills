# infra/

Deployment definitions live here. The repo is deliberately deploy-target-agnostic until a
target is chosen; what makes that cheap is the contract the API already honours:

| Contract                         | Where                                    |
| -------------------------------- | ---------------------------------------- |
| Single container image           | `apps/api/Dockerfile`                    |
| All config via environment       | `apps/api/src/config.ts` (zod-validated) |
| Liveness / readiness             | `GET /health`, `GET /ready`              |
| Migrations as a one-shot command | `npm run db:migrate`                     |
| Structured JSON logs to stdout   | pino                                     |

Current target (from `prototype.yaml`): **__DEPLOY_TARGET__**.

Run `/proto-deploy railway` or `/proto-deploy aws` to populate this directory, or add
your own. Record the choice as an ADR either way.
