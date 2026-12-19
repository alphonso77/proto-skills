// Framework-free business logic. Routes call this; tests can call it directly.
import type { CreateItemRequest, Item } from '@__APP_NAME__/shared';
import { desc } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { items } from '../db/schema.js';

export const createItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
}) satisfies z.ZodType<CreateItemRequest>;

function toItem(row: typeof items.$inferSelect): Item {
  return { id: row.id, name: row.name, createdAt: row.createdAt.toISOString() };
}

export function itemsService(db: Db) {
  return {
    async list(): Promise<Item[]> {
      const rows = await db.select().from(items).orderBy(desc(items.createdAt)).limit(100);
      return rows.map(toItem);
    },
    async create(input: CreateItemRequest): Promise<Item> {
      const data = createItemSchema.parse(input);
      const [row] = await db.insert(items).values(data).returning();
      if (!row) throw new Error('Insert returned no row');
      return toItem(row);
    },
  };
}
