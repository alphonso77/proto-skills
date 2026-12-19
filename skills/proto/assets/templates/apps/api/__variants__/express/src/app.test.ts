import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './db/client.js';

const hasDb = Boolean(process.env.DATABASE_URL);

const config = loadConfig({
  ...process.env,
  NODE_ENV: 'test',
  LOG_LEVEL: 'fatal',
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://unused:unused@localhost:1/unused',
});
const db = createDb(config.DATABASE_URL);
const { app, close } = buildApp({ config, db });

afterAll(() => close());

describe('health', () => {
  it('GET /health is ok without a database', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok' });
  });
});

describe.skipIf(!hasDb)('items (needs DATABASE_URL)', () => {
  it('rejects an empty name', async () => {
    const res = await request(app).post('/api/v1/items').send({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates and lists an item', async () => {
    const name = `test-${Date.now()}`;
    const created = await request(app).post('/api/v1/items').send({ name });
    expect(created.status).toBe(201);
    const list = await request(app).get('/api/v1/items');
    expect(list.status).toBe(200);
    expect(list.body.some((i: { name: string }) => i.name === name)).toBe(true);
  });

  it('GET /ready reports the database', async () => {
    const res = await request(app).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body.checks.database).toBe('ok');
  });
});
