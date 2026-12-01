import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { cents, currency, id, timestamps } from './_columns.ts';
import { users } from './identity.ts';

export const clients = pgTable('clients', {
  id: id(),
  name: text('name').notNull().unique(),
  /** Invoices for this client are issued in this currency. */
  currency: currency().notNull().default('EUR'),
  address: text('address'),
  note: text('note'),
  archived: boolean('archived').notNull().default(false),
  ...timestamps(),
});

export const projects = pgTable(
  'projects',
  {
    id: id(),
    /** NULL = internal project. */
    clientId: uuid('client_id').references(() => clients.id),
    name: text('name').notNull(),
    color: text('color').notNull().default('#3b82f6'),
    /** Default for new entries; each entry can override. */
    billable: boolean('billable').notNull().default(true),
    /** Public = everyone can track to it; private = only project_members. */
    isPublic: boolean('is_public').notNull().default(true),
    estimateMinutes: integer('estimate_minutes'),
    budgetCents: cents('budget_cents'),
    /** Alert when tracked cost/time reaches this % of budget/estimate. */
    budgetAlertPercent: smallint('budget_alert_percent').notNull().default(80),
    archived: boolean('archived').notNull().default(false),
    ...timestamps(),
  },
  (t) => [unique('projects_client_name_unique').on(t.clientId, t.name).nullsNotDistinct()],
);

export const projectMembers = pgTable(
  'project_members',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    isManager: boolean('is_manager').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.userId] })],
);

export const tasks = pgTable(
  'tasks',
  {
    id: id(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    estimateMinutes: integer('estimate_minutes'),
    done: boolean('done').notNull().default(false),
    archived: boolean('archived').notNull().default(false),
    ...timestamps(),
  },
  (t) => [unique('tasks_project_name_unique').on(t.projectId, t.name)],
);

export const tags = pgTable(
  'tags',
  {
    id: id(),
    name: text('name').notNull(),
    archived: boolean('archived').notNull().default(false),
    ...timestamps(),
  },
  (t) => [uniqueIndex('tags_name_lower_idx').on(sql`lower(${t.name})`)],
);

export const milestones = pgTable(
  'milestones',
  {
    id: id(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    dueOn: date('due_on').notNull(),
    ...timestamps(),
  },
  (t) => [index('milestones_project_idx').on(t.projectId)],
);

/** Planned work: "Ana is on Project X, 4h/day, 1-14 Dec". Compared with tracked time for forecasting. */
export const scheduleAssignments = pgTable(
  'schedule_assignments',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    minutesPerDay: integer('minutes_per_day').notNull(),
    note: text('note'),
    ...timestamps(),
  },
  (t) => [index('schedule_user_dates_idx').on(t.userId, t.startsOn)],
);
