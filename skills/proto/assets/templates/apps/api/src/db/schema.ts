import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Placeholder entity. Replace with the first real domain object; keep the conventions
// (snake_case columns, id + created_at on every table). See docs/design/data-model.md.
export const __ENTITY__ = pgTable('__ENTITY__', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
