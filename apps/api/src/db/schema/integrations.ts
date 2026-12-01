import { bigint, boolean, index, jsonb, pgTable, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps, timestamptz } from './_columns.ts';
import { users } from './identity.ts';

export const webhooks = pgTable('webhooks', {
  id: id(),
  url: text('url').notNull(),
  /** Used to sign payloads (HMAC) so receivers can verify they came from us. */
  secret: text('secret').notNull(),
  events: text('events').array().notNull(),
  active: boolean('active').notNull().default(true),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  ...timestamps(),
});

export const webhookDeliveries = pgTable(
  'webhook_deliveries',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    webhookId: uuid('webhook_id')
      .notNull()
      .references(() => webhooks.id, { onDelete: 'cascade' }),
    event: text('event').notNull(),
    payload: jsonb('payload').notNull(),
    responseStatus: smallint('response_status'),
    attempts: smallint('attempts').notNull().default(0),
    deliveredAt: timestamptz('delivered_at'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [index('webhook_deliveries_webhook_idx').on(t.webhookId, t.createdAt)],
);

/** A shared device (tablet at the door) for PIN/QR clock-in. */
export const kiosks = pgTable('kiosks', {
  id: id(),
  name: text('name').notNull(),
  /** The device authenticates with a long random token; only its hash is stored. */
  tokenHash: text('token_hash').notNull().unique(),
  requirePhoto: boolean('require_photo').notNull().default(false),
  active: boolean('active').notNull().default(true),
  ...timestamps(),
});
