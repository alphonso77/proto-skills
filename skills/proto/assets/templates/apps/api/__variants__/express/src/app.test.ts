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

  it('unknown routes get the error envelope', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe.skipIf(!hasDb)('__ENTITY__ (needs DATABASE_URL)', () => {
  it('rejects an empty name', async () => {
    const res = await request(app).post('/api/v1/__ENTITY__').send({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates and lists', async () => {
    const name = `test-${Date.now()}`;
    const created = await request(app).post('/api/v1/__ENTITY__').send({ name });
    expect(created.status).toBe(201);
    const list = await request(app).get('/api/v1/__ENTITY__');
    expect(list.status).toBe(200);
    expect(list.body.some((i: { name: string }) => i.name === name)).toBe(true);
  });

  it('deletes, then 404s, and rejects a bad id', async () => {
    const created = await request(app).post('/api/v1/__ENTITY__').send({ name: `del-${Date.now()}` });
    const { id } = created.body;
    expect((await request(app).delete(`/api/v1/__ENTITY__/${id}`)).status).toBe(204);
    expect((await request(app).delete(`/api/v1/__ENTITY__/${id}`)).status).toBe(404);
    expect((await request(app).delete('/api/v1/__ENTITY__/abc')).status).toBe(400);
  });
__IF_LIVE__

  // Streams need a real socket. `connection: close` keeps the server from waiting on an idle
  // keep-alive socket when it shuts down.
  it('streams a __ENTITY__-changed event on connect, after a create and after a delete', async () => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((r) => server.once('listening', () => r()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('no address');
    const base = `http://127.0.0.1:${addr.port}`;
    const signal = AbortSignal.timeout(5000);
    try {
      const res = await fetch(`${base}/api/v1/__ENTITY__/events`, {
        headers: { connection: 'close' },
        signal,
      });
      expect(res.headers.get('content-type')).toContain('text/event-stream');
      const reader = (res.body as ReadableStream<Uint8Array>).getReader();
      const decoder = new TextDecoder();
      let seen = '';
      const count = () => seen.split('event: __ENTITY__-changed').length - 1;
      const waitFor = async (n: number) => {
        while (count() < n) {
          const { done, value } = await reader.read();
          if (done) throw new Error('stream ended early');
          seen += decoder.decode(value);
        }
      };
      await waitFor(1);
      const created = await fetch(`${base}/api/v1/__ENTITY__`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', connection: 'close' },
        body: JSON.stringify({ name: `sse-${Date.now()}` }),
        signal,
      });
      const { id } = (await created.json()) as { id: number };
      await waitFor(2);
      const removed = await fetch(`${base}/api/v1/__ENTITY__/${id}`, {
        method: 'DELETE',
        headers: { connection: 'close' },
        signal,
      });
      await removed.arrayBuffer();
      await waitFor(3);
      await reader.cancel();
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });
__END_IF__

  it('GET /ready reports the database', async () => {
    const res = await request(app).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body.checks.database).toBe('ok');
  });
});
