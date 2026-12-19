import type { HealthResponse, ReadyResponse } from '@__APP_NAME__/shared';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { ZodError } from 'zod';
import type { Config } from './config.js';
import type { createDb } from './db/client.js';
import { createItemSchema, itemsService } from './items/service.js';

export interface AppDeps {
  config: Config;
  db: ReturnType<typeof createDb>;
}

export function buildApp({ config, db }: AppDeps) {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
    genReqId: () => crypto.randomUUID(),
  });

  app.register(helmet);
  app.register(cors, { origin: config.CORS_ORIGINS.length ? config.CORS_ORIGINS : false });
  app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } }),
  );

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: err.issues.map((i) => i.message).join('; ') },
      });
    }
    app.log.error(err);
    const e = err as { statusCode?: number; message?: string };
    const status = e.statusCode && e.statusCode >= 400 ? e.statusCode : 500;
    return reply.status(status).send({
      error: {
        code: status === 500 ? 'INTERNAL' : 'REQUEST_ERROR',
        message: status === 500 ? 'Internal error' : (e.message ?? 'Request error'),
      },
    });
  });

  app.get(
    '/health',
    async (): Promise<HealthResponse> => ({
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
    }),
  );

  app.get('/ready', async (_req, reply) => {
    const ok = await db.ping();
    const body: ReadyResponse = {
      status: ok ? 'ok' : 'degraded',
      checks: { database: ok ? 'ok' : 'error' },
    };
    return reply.status(ok ? 200 : 503).send(body);
  });

  const items = itemsService(db.db);
  app.get('/api/v1/items', async () => items.list());
  app.post('/api/v1/items', async (req, reply) => {
    const created = await items.create(createItemSchema.parse(req.body));
    return reply.status(201).send(created);
  });

  app.addHook('onClose', async () => db.close());
  return app;
}
