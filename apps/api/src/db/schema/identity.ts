import { sql } from 'drizzle-orm';
import {
  boolean,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps, timestamptz } from './_columns.ts';
import { userRole } from './enums.ts';

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    /** NULL for SSO-only accounts. */
    passwordHash: text('password_hash'),
    role: userRole('role').notNull().default('user'),
    /** IANA zone, e.g. 'Europe/Belgrade'. Used to decide what "today" and "this week" mean. */
    timezone: text('timezone').notNull().default('Europe/Belgrade'),
    /** 1 = Monday ... 7 = Sunday (ISO). */
    weekStart: smallint('week_start').notNull().default(1),
    kioskPinHash: text('kiosk_pin_hash'),
    customFields: jsonb('custom_fields').$type<Record<string, unknown>>().notNull().default({}),
    active: boolean('active').notNull().default(true),
    ...timestamps(),
  },
  (t) => [uniqueIndex('users_email_lower_idx').on(sql`lower(${t.email})`)],
);

/** One row per linked SSO login (Google, Microsoft, ...). */
export const authIdentities = pgTable(
  'auth_identities',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    subject: text('subject').notNull(),
    ...timestamps(),
  },
  (t) => [uniqueIndex('auth_identities_provider_subject_idx').on(t.provider, t.subject)],
);

/** Personal API keys for the public REST API. Only the hash is stored. */
export const apiKeys = pgTable('api_keys', {
  id: id(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  keyHash: text('key_hash').notNull().unique(),
  lastUsedAt: timestamptz('last_used_at'),
  revokedAt: timestamptz('revoked_at'),
  ...timestamps(),
});

export const userGroups = pgTable('user_groups', {
  id: id(),
  name: text('name').notNull().unique(),
  ...timestamps(),
});

export const userGroupMembers = pgTable(
  'user_group_members',
  {
    groupId: uuid('group_id')
      .notNull()
      .references(() => userGroups.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** A team manager approves timesheets / time off for the group. */
    isManager: boolean('is_manager').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.userId] })],
);
