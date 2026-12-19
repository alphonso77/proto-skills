import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
const app = buildApp({ config, db });

beforeAll(() => app.ready());
afterAll(() => app.close());

describe('health', () => {
  it('GET /health is ok without a database', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok' });
  });
});

describe.skipIf(!hasDb)('items (needs DATABASE_URL)', () => {
  it('rejects an empty name', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/items', payload: { name: '' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('creates and lists an item', async () => {
    const name = `test-${Date.now()}`;
    const created = await app.inject({ method: 'POST', url: '/api/v1/items', payload: { name } });
    expect(created.statusCode).toBe(201);
    const list = await app.inject({ method: 'GET', url: '/api/v1/items' });
    expect(list.statusCode).toBe(200);
    expect(list.json().some((i: { name: string }) => i.name === name)).toBe(true);
  });

  it('GET /ready reports the database', async () => {
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json().checks.database).toBe('ok');
  });
});
