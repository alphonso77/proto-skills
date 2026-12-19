# Railway deployment for __APP_NAME__

Config: `railway.json` (Dockerfile build, `/health` check, migrations as pre-deploy command).

```bash
npm i -g @railway/cli && railway login
railway init
railway add --database postgres
railway variables set NODE_ENV=production API_PORT=__API_PORT__ LOG_LEVEL=info CORS_ORIGINS=https://<web-domain>
railway up
```

Secrets to set in the Railway dashboard (never in git): `DATABASE_URL` is injected by the
Postgres plugin; set `CORS_ORIGINS` to the web app's origin.

## Tear down

Railway bills by usage, so a finished experiment should be deleted, not paused. Order matters
only if the data matters.

```bash
railway connect postgres                 # optional: psql shell to inspect or dump first
railway down                             # remove the current deployment, keep the project
railway delete                           # delete the whole project: services, Postgres volume, domains
railway unlink                           # forget the project link stored under ~/.railway
```

Or in the dashboard: project Settings, Danger zone, Delete project. Nothing in this repo
changes; `railway.json` and `infra/railway/` are code and stay for the next deploy.
