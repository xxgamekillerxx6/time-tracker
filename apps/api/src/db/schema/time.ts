import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps, timestamptz } from './_columns.ts';
import { entrySource, entryType } from './enums.ts';
import { invoices } from './finance.ts';
import { users } from './identity.ts';
import { projects, tags, tasks } from './work.ts';

/**
 * The core table. A running timer is simply a row with ended_at = NULL.
 * Overlapping entries are allowed (people multitask); the UI warns and audits flag them.
 */
export const timeEntries = pgTable(
  'time_entries',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id),
    taskId: uuid('task_id').references(() => tasks.id),
    description: text('description').notNull().default(''),
    startedAt: timestamptz('started_at').notNull(),
    endedAt: timestamptz('ended_at'),
    type: entryType('type').notNull().default('work'),
    billable: boolean('billable').notNull().default(true),
    source: entrySource('source').notNull().default('timer'),
    /** Set when the entry is billed; invoiced entries become read-only. */
    invoiceId: uuid('invoice_id').references(() => invoices.id),
    kioskPhotoKey: text('kiosk_photo_key'),
    customFields: jsonb('custom_fields').$type<Record<string, unknown>>().notNull().default({}),
    ...timestamps(),
  },
  (t) => [
    index('time_entries_user_started_idx').on(t.userId, t.startedAt),
    index('time_entries_project_started_idx').on(t.projectId, t.startedAt),
    uniqueIndex('time_entries_one_running_per_user')
      .on(t.userId)
      .where(sql`${t.endedAt} is null`),
    check(
      'time_entries_ended_after_started',
      sql`${t.endedAt} is null or ${t.endedAt} > ${t.startedAt}`,
    ),
  ],
);

export const timeEntryTags = pgTable(
  'time_entry_tags',
  {
    entryId: uuid('entry_id')
      .notNull()
      .references(() => timeEntries.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.entryId, t.tagId] }),
    index('time_entry_tags_tag_idx').on(t.tagId),
  ],
);

/** "Start the same thing again" shortcuts. */
export const favoriteEntries = pgTable('favorite_entries', {
  id: id(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
  taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'cascade' }),
  description: text('description').notNull().default(''),
  billable: boolean('billable').notNull().default(true),
  tagIds: uuid('tag_ids')
    .array()
    .notNull()
    .default(sql`'{}'::uuid[]`),
  position: integer('position').notNull().default(0),
  ...timestamps(),
});

export interface TemplateRow {
  projectId: string;
  taskId: string | null;
  /** Minutes for each weekday, index 0 = week start. */
  minutes: [number, number, number, number, number, number, number];
}

/** Saved weekly timesheet layouts ("my usual week"). */
export const timesheetTemplates = pgTable('timesheet_templates', {
  id: id(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  rows: jsonb('rows').$type<TemplateRow[]>().notNull().default([]),
  ...timestamps(),
});
