// Framework-free business logic. Routes call this; tests can call it directly.
import type { Create__ENTITY_PASCAL__Request, __ENTITY_PASCAL__ } from '@__APP_NAME__/shared';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { __ENTITY__ } from '../db/schema.js';

export const create__ENTITY_PASCAL__Schema = z.object({
  name: z.string().trim().min(1).max(200),
}) satisfies z.ZodType<Create__ENTITY_PASCAL__Request>;

export const __ENTITY_ONE__IdSchema = z.object({ id: z.coerce.number().int().positive() });

function to__ENTITY_PASCAL__(row: typeof __ENTITY__.$inferSelect): __ENTITY_PASCAL__ {
  return { id: row.id, name: row.name, createdAt: row.createdAt.toISOString() };
}

export function __ENTITY__Service(db: Db) {
  return {
    async list(): Promise<__ENTITY_PASCAL__[]> {
      const rows = await db.select().from(__ENTITY__).orderBy(desc(__ENTITY__.createdAt)).limit(100);
      return rows.map(to__ENTITY_PASCAL__);
    },
    async create(input: Create__ENTITY_PASCAL__Request): Promise<__ENTITY_PASCAL__> {
      const data = create__ENTITY_PASCAL__Schema.parse(input);
      const [row] = await db.insert(__ENTITY__).values(data).returning();
      if (!row) throw new Error('Insert returned no row');
      return to__ENTITY_PASCAL__(row);
    },
    /** Returns false when no row has that id. */
    async remove(id: number): Promise<boolean> {
      const rows = await db.delete(__ENTITY__).where(eq(__ENTITY__.id, id)).returning({ id: __ENTITY__.id });
      return rows.length > 0;
    },
  };
}
