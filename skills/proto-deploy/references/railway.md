# Railway

Best when the goal is a public URL quickly with a managed Postgres and almost no IaC.
Trade-off: less control over networking, scaling and regions; vendor-specific config.

## What gets generated: `infra/railway/`

- `railway.json`: builder = Dockerfile at `apps/api/Dockerfile`, health check path `/health`,
  restart policy, and `preDeployCommand` running migrations.
- `README.md`: the click-path and CLI path below, filled in.

Copy `railway.json` to the repo root as well if the user wants Railway to pick it up
automatically (Railway reads `railway.json` from the service root).

## First deploy

```bash
npm i -g @railway/cli && railway login
railway init                       # creates the project
railway add --database postgres    # managed Postgres; sets DATABASE_URL on the service
railway variables set NODE_ENV=production CORS_ORIGINS=https://<web-domain> LOG_LEVEL=info API_PORT=__API_PORT__
railway up                         # builds from the Dockerfile
```

Railway injects `PORT`; the API reads `API_PORT`. Either set `API_PORT` to match the service
port (above) or expose `PORT` as an alias in `config.ts`. Prefer setting the variable.

The web app: deploy as a second service from `apps/web/Dockerfile` with
`API_UPSTREAM=http://<api-service>.railway.internal:__API_PORT__`, or host the static build on
any CDN and set `CORS_ORIGINS` accordingly.

## Tear down

One Railway project per prototype, named after the app, so cleanup is always "delete the
project" with nothing shared. `railway down` removes the deployment; `railway delete` (or
the dashboard's Danger zone) removes the project with its Postgres volume and domains; dump
data first with `railway connect postgres` if it matters. Put this in
`docs/runbooks/railway.md` with the deploy steps.

## Secrets the user provides

`DATABASE_URL` (from the Railway Postgres plugin), `CORS_ORIGINS`. Nothing else for the
template; list any the app has grown.
