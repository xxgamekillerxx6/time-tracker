import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { cents, currency, id, timestamps, timestamptz } from './_columns.ts';
import { invoiceItemKind, invoiceStatus, rateKind, recurrence } from './enums.ts';
import { users } from './identity.ts';
import { clients, projects } from './work.ts';

/**
 * Rate history. Rows are never updated; a new rate is a new row with a later effective_from.
 * A past entry uses the rate that was in effect at its started_at, so changing a rate
 * never rewrites history.
 *
 * Scope comes from which columns are set (most specific wins):
 *   project_id + user_id  -> this person on this project
 *   project_id only       -> project rate
 *   user_id only          -> this person's default
 *   neither               -> company default
 */
export const rates = pgTable(
  'rates',
  {
    id: id(),
    kind: rateKind('kind').notNull(),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    hourlyCents: cents('hourly_cents').notNull(),
    currency: currency().notNull(),
    effectiveFrom: timestamptz('effective_from').notNull(),
    ...timestamps(),
  },
  (t) => [
    unique('rates_scope_effective_unique')
      .on(t.kind, t.projectId, t.userId, t.effectiveFrom)
      .nullsNotDistinct(),
  ],
);

export const expenseCategories = pgTable('expense_categories', {
  id: id(),
  name: text('name').notNull().unique(),
  archived: boolean('archived').notNull().default(false),
  ...timestamps(),
});

export const expenses = pgTable(
  'expenses',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    projectId: uuid('project_id').references(() => projects.id),
    categoryId: uuid('category_id').references(() => expenseCategories.id),
    spentOn: date('spent_on').notNull(),
    amountCents: cents('amount_cents').notNull(),
    currency: currency().notNull(),
    billable: boolean('billable').notNull().default(true),
    reimbursable: boolean('reimbursable').notNull().default(false),
    reimbursedAt: timestamptz('reimbursed_at'),
    note: text('note'),
    /** Object key in S3 storage, not a URL: URLs are signed on demand. */
    receiptKey: text('receipt_key'),
    invoiceId: uuid('invoice_id').references(() => invoices.id),
    ...timestamps(),
  },
  (t) => [index('expenses_user_spent_idx').on(t.userId, t.spentOn)],
);

export const recurringInvoices = pgTable('recurring_invoices', {
  id: id(),
  clientId: uuid('client_id')
    .notNull()
    .references(() => clients.id),
  frequency: recurrence('frequency').notNull(),
  nextIssueOn: date('next_issue_on').notNull(),
  daysUntilDue: smallint('days_until_due').notNull().default(15),
  /** Fixed lines and options copied onto each generated invoice. */
  template: jsonb('template').$type<Record<string, unknown>>().notNull().default({}),
  active: boolean('active').notNull().default(true),
  ...timestamps(),
});

export const invoices = pgTable(
  'invoices',
  {
    id: id(),
    number: text('number').notNull().unique(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id),
    status: invoiceStatus('status').notNull().default('draft'),
    currency: currency().notNull(),
    issuedOn: date('issued_on'),
    dueOn: date('due_on'),
    periodStart: date('period_start'),
    periodEnd: date('period_end'),
    taxPercent: numeric('tax_percent', { precision: 5, scale: 2 }).notNull().default('0'),
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2 }).notNull().default('0'),
    subtotalCents: cents('subtotal_cents').notNull().default(0),
    totalCents: cents('total_cents').notNull().default(0),
    pdfKey: text('pdf_key'),
    recurringInvoiceId: uuid('recurring_invoice_id').references(() => recurringInvoices.id),
    notes: text('notes'),
    ...timestamps(),
  },
  (t) => [index('invoices_client_idx').on(t.clientId)],
);

export const invoiceItems = pgTable('invoice_items', {
  id: id(),
  invoiceId: uuid('invoice_id')
    .notNull()
    .references(() => invoices.id, { onDelete: 'cascade' }),
  kind: invoiceItemKind('kind').notNull(),
  projectId: uuid('project_id').references(() => projects.id),
  description: text('description').notNull(),
  /** Hours for time lines, count for others. */
  quantity: numeric('quantity', { precision: 12, scale: 2 }).notNull(),
  unitPriceCents: cents('unit_price_cents').notNull(),
  amountCents: cents('amount_cents').notNull(),
  position: integer('position').notNull().default(0),
});
