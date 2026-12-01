import { pgEnum } from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['admin', 'project_manager', 'team_manager', 'user']);

export const entrySource = pgEnum('entry_source', ['timer', 'manual', 'kiosk', 'import']);
export const entryType = pgEnum('entry_type', ['work', 'break']);

export const rateKind = pgEnum('rate_kind', ['billable', 'cost']);
export const roundingMode = pgEnum('rounding_mode', ['nearest', 'up', 'down']);

export const invoiceStatus = pgEnum('invoice_status', ['draft', 'issued', 'paid', 'void']);
export const invoiceItemKind = pgEnum('invoice_item_kind', ['time', 'expense', 'fixed']);
export const recurrence = pgEnum('recurrence', ['weekly', 'monthly', 'quarterly', 'yearly']);

export const requestStatus = pgEnum('request_status', [
  'pending',
  'approved',
  'rejected',
  'withdrawn',
]);
export const timeOffUnit = pgEnum('time_off_unit', ['days', 'hours']);

export const customFieldTarget = pgEnum('custom_field_target', ['user', 'time_entry']);
export const customFieldType = pgEnum('custom_field_type', [
  'text',
  'number',
  'select',
  'checkbox',
]);
