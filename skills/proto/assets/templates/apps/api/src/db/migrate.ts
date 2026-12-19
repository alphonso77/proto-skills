// One-shot migration runner: `npm run db:migrate`. Used locally, in CI and by deploy targets.

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadConfig } from '../config.js';
import { createDb } from './client.js';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsFolder = join(here, '..', '..', 'drizzle');

const config = loadConfig();
const { db, close } = createDb(config.DATABASE_URL);
try {
  await migrate(db, { migrationsFolder });
  console.log('Migrations applied');
} finally {
  await close();
}
