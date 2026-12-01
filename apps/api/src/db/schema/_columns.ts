import { bigint, char, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Random UUID primary key. Not guessable, can be generated anywhere. */
export const id = () => uuid('id').primaryKey().defaultRandom();

/** Always timestamptz: Postgres stores UTC and converts on the way out. */
export const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const timestamps = () => ({
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Money as integer cents. Floats can't represent 0.1 exactly; integers can. */
export const cents = (name: string) => bigint(name, { mode: 'number' });

/** ISO 4217 currency code, e.g. 'EUR', 'RSD'. */
export const currency = (name = 'currency') => char(name, { length: 3 });
