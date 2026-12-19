import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './db/client.js';

const config = loadConfig();
const db = createDb(config.DATABASE_URL);
const { app, logger, close } = buildApp({ config, db });

const server = app.listen(config.API_PORT, '0.0.0.0', () => {
  logger.info({ port: config.API_PORT }, 'api listening');
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'shutting down');
  server.close(async () => {
    await close();
    process.exit(0);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
