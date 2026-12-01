import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  inet,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { currency, id, timestamps, timestamptz } from './_columns.ts';
import {
  customFieldTarget,
  customFieldType,
  requestStatus,
  roundingMode,
  timeOffUnit,
} from './enums.ts';
import { users } from './identity.ts';

/** Company-wide settings. Exactly one row (id = 1). */
export const settings = pgTable(
  'settings',
  {
    id: smallint('id').primaryKey().default(1),
    companyName: text('company_name').notNull().default('My Company'),
    defaultCurrency: currency('default_currency').notNull().default('EUR'),
    weekStart: smallint('week_start').notNull().default(1),
    /** 0 = no rounding. Applied in reports/invoices, never to stored entries. */
    roundingMinutes: smallint('rounding_minutes').notNull().default(0),
    roundingMode: roundingMode('rounding_mode').notNull().default('nearest'),
    /** Entries that start before this date can't be created or changed. */
    lockedBefore: date('locked_before'),
    forceTimer: boolean('force_timer').notNull().default(false),
    /** e.g. { project: true, description: true, tags: false } */
    requiredFields: jsonb('required_fields').$type<Record<string, boolean>>().notNull().default({}),
    idleThresholdMinutes: smallint('idle_threshold_minutes').notNull().default(10),
    longEntryAlertMinutes: smallint('long_entry_alert_minutes').notNull().default(600),
    ...timestamps(),
  },
  (t) => [check('settings_singleton', sql`${t.id} = 1`)],
);

export const customFields = pgTable('custom_fields', {
  id: id(),
  target: customFieldTarget('target').notNull(),
  name: text('name').notNull(),
  type: customFieldType('type').notNull(),
  /** Allowed values for 'select'. */
  options: jsonb('options').$type<string[]>().notNull().default([]),
  required: boolean('required').notNull().default(false),
  archived: boolean('archived').notNull().default(false),
  ...timestamps(),
});

export const timesheetApprovals = pgTable(
  'timesheet_approvals',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    status: requestStatus('status').notNull().default('pending'),
    submittedAt: timestamptz('submitted_at').notNull().defaultNow(),
    reviewerId: uuid('reviewer_id').references(() => users.id),
    reviewedAt: timestamptz('reviewed_at'),
    note: text('note'),
    ...timestamps(),
  },
  (t) => [
    unique('timesheet_approvals_user_period_unique').on(t.userId, t.periodStart),
    check('timesheet_approvals_period_valid', sql`${t.periodEnd} >= ${t.periodStart}`),
  ],
);

export const timeOffPolicies = pgTable('time_off_policies', {
  id: id(),
  name: text('name').notNull().unique(),
  unit: timeOffUnit('unit').notNull().default('days'),
  yearlyAllowance: numeric('yearly_allowance', { precision: 6, scale: 2 }).notNull().default('0'),
  requiresApproval: boolean('requires_approval').notNull().default(true),
  archived: boolean('archived').notNull().default(false),
  ...timestamps(),
});

export const timeOffRequests = pgTable(
  'time_off_requests',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    policyId: uuid('policy_id')
      .notNull()
      .references(() => timeOffPolicies.id),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    /** Set for partial days when the policy unit is hours. */
    hours: numeric('hours', { precision: 6, scale: 2 }),
    status: requestStatus('status').notNull().default('pending'),
    note: text('note'),
    reviewerId: uuid('reviewer_id').references(() => users.id),
    reviewedAt: timestamptz('reviewed_at'),
    ...timestamps(),
  },
  (t) => [
    index('time_off_user_dates_idx').on(t.userId, t.startsOn),
    check('time_off_dates_valid', sql`${t.endsOn} >= ${t.startsOn}`),
  ],
);

export const holidays = pgTable(
  'holidays',
  {
    id: id(),
    name: text('name').notNull(),
    on: date('on').notNull(),
    ...timestamps(),
  },
  (t) => [unique('holidays_on_name_unique').on(t.on, t.name)],
);

/** Append-only: who changed what, with before/after snapshots. Never updated or deleted. */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    /** NULL = system (worker, migration). */
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: uuid('entity_id'),
    before: jsonb('before'),
    after: jsonb('after'),
    ip: inet('ip'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('audit_logs_entity_idx').on(t.entityType, t.entityId),
    index('audit_logs_created_idx').on(t.createdAt),
  ],
);
