import type { HealthResponse, ReadyResponse } from '@__APP_NAME__/shared';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { ZodError } from 'zod';
import type { Config } from './config.js';
import type { createDb } from './db/client.js';
import { createItemSchema, itemsService } from './items/service.js';

export interface AppDeps {
  config: Config;
  db: ReturnType<typeof createDb>;
}

export function buildApp({ config, db }: AppDeps) {
  const logger = pino({ level: config.LOG_LEVEL });
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGINS.length ? config.CORS_ORIGINS : false }));
  app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));
  app.use(pinoHttp({ logger, genReqId: () => crypto.randomUUID() }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    const body: HealthResponse = { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
    res.json(body);
  });

  app.get('/ready', async (_req, res) => {
    const ok = await db.ping();
    const body: ReadyResponse = {
      status: ok ? 'ok' : 'degraded',
      checks: { database: ok ? 'ok' : 'error' },
    };
    res.status(ok ? 200 : 503).json(body);
  });

  const items = itemsService(db.db);
  app.get('/api/v1/items', async (_req, res) => {
    res.json(await items.list());
  });
  app.post('/api/v1/items', async (req, res) => {
    const created = await items.create(createItemSchema.parse(req.body));
    res.status(201).json(created);
  });

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
  });

  // Express 5 forwards rejected promises here automatically.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: err.issues.map((i) => i.message).join('; ') },
      });
      return;
    }
    logger.error(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Internal error' } });
  });

  return { app, logger, close: () => db.close() };
}
