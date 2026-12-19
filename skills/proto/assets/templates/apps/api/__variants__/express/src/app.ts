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
__IF_LIVE__
import { createChangeEvents } from './events.js';
__END_IF__
import { create__ENTITY_PASCAL__Schema, __ENTITY_ONE__IdSchema, __ENTITY__Service } from './__ENTITY__/service.js';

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

  const __ENTITY__ = __ENTITY__Service(db.db);
__IF_LIVE__
  const events = createChangeEvents('__ENTITY__-changed');
  // Server-sent events: one long-lived response per client (see events.ts).
  app.get('/api/v1/__ENTITY__/events', (req, res) => events.attach(req, res));
__END_IF__
  app.get('/api/v1/__ENTITY__', async (_req, res) => {
    res.json(await __ENTITY__.list());
  });
  app.post('/api/v1/__ENTITY__', async (req, res) => {
    const created = await __ENTITY__.create(create__ENTITY_PASCAL__Schema.parse(req.body));
__IF_LIVE__
    events.publish();
__END_IF__
    res.status(201).json(created);
  });
  app.delete('/api/v1/__ENTITY__/:id', async (req, res) => {
    const { id } = __ENTITY_ONE__IdSchema.parse(req.params);
    const removed = await __ENTITY__.remove(id);
    if (!removed) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
      return;
    }
__IF_LIVE__
    events.publish();
__END_IF__
    res.status(204).end();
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

  const close = async () => {
__IF_LIVE__
    events.closeAll(); // open streams would otherwise block shutdown
__END_IF__
    await db.close();
  };
  return { app, logger, close };
}
