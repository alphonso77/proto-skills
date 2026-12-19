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
