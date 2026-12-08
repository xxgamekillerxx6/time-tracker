import { z } from 'zod';
import { isTimeZone } from './time.ts';

export * from './time.ts';

// ---------- building blocks ----------

const name = z.string().trim().min(1, 'Required').max(200);
const email = z.email().trim().toLowerCase();
/** NIST: length matters more than complexity rules. */
const password = z.string().min(10, 'At least 10 characters').max(200);
const currency = z.string().regex(/^[A-Z]{3}$/, 'Three capital letters, e.g. EUR');
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'A hex color, e.g. #3b82f6');

export const roles = ['admin', 'user'] as const;
export type Role = (typeof roles)[number];

// ---------- auth ----------

export const loginInput = z.object({ email, password: z.string().min(1).max(200) });
export const changePasswordInput = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: password,
});
/** Your own preferences: they decide what "today" and "this week" mean for you. */
export const preferencesInput = z
  .object({
    timezone: z.string().refine(isTimeZone, 'Unknown time zone'),
    weekStart: z.int().min(1).max(7),
  })
  .partial();

// ---------- users & groups (admin) ----------

export const createUserInput = z.object({
  email,
  name,
  password,
  role: z.enum(roles).default('user'),
});
export const updateUserInput = z
  .object({ name, role: z.enum(roles), active: z.boolean(), password })
  .partial();

export const groupInput = z.object({ name });
export const memberInput = z.object({ isManager: z.boolean().default(false) });

// ---------- clients, projects, tasks, tags ----------
// Fields are defined once WITHOUT defaults. Create schemas add defaults; update schemas must
// not have them: zod's .partial() keeps defaults, so a PATCH of just the name would reset
// every other field to its default.

const clientFields = { name, currency, note: z.string().max(2000).nullish() };
export const createClientInput = z.object({ ...clientFields, currency: currency.default('EUR') });
export const updateClientInput = z.object({ ...clientFields, archived: z.boolean() }).partial();

const projectFields = {
  name,
  clientId: z.uuid().nullish(),
  color,
  billable: z.boolean(),
  isPublic: z.boolean(),
};
export const createProjectInput = z.object({
  ...projectFields,
  color: color.default('#3b82f6'),
  billable: z.boolean().default(true),
  isPublic: z.boolean().default(true),
});
export const updateProjectInput = z.object({ ...projectFields, archived: z.boolean() }).partial();

export const createTaskInput = z.object({ name });
export const updateTaskInput = z
  .object({ name, done: z.boolean(), archived: z.boolean() })
  .partial();

export const createTagInput = z.object({ name });
export const updateTagInput = z.object({ name, archived: z.boolean() }).partial();

// ---------- time entries ----------

/** An ISO timestamp with an offset ("2026-12-08T09:00:00Z"), turned into a Date. */
const instant = z.iso.datetime({ offset: true }).transform((s) => new Date(s));
/** A calendar day: "2026-12-08". */
const isoDate = z.iso.date();

const entryFields = {
  description: z.string().trim().max(3000),
  projectId: z.uuid().nullable(),
  taskId: z.uuid().nullable(),
  tagIds: z.array(z.uuid()).max(50),
  /** Omitted on create: the project's default applies. */
  billable: z.boolean(),
};

export const startTimerInput = z.object({
  ...entryFields,
  description: entryFields.description.default(''),
  projectId: entryFields.projectId.default(null),
  taskId: entryFields.taskId.default(null),
  tagIds: entryFields.tagIds.default([]),
  billable: z.boolean().optional(),
});
export const createEntryInput = startTimerInput
  .extend({ startedAt: instant, endedAt: instant })
  .refine((e) => e.endedAt > e.startedAt, {
    message: 'Must be after the start',
    path: ['endedAt'],
  });
export const updateEntryInput = z
  .object({ ...entryFields, startedAt: instant, endedAt: instant })
  .partial();

export const entriesQuery = z.object({ from: instant, to: instant });
export const timesheetQuery = z.object({ week: isoDate });
export const timesheetCellInput = z.object({
  date: isoDate,
  projectId: z.uuid(),
  taskId: z.uuid().nullable().default(null),
  minutes: z
    .int()
    .min(0)
    .max(24 * 60),
});

// ---------- response shapes (what the API sends back) ----------

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  /** IANA zone, e.g. "Europe/Belgrade". */
  timezone: string;
  /** 1 = Monday ... 7 = Sunday. */
  weekStart: number;
}

export interface Group {
  id: string;
  name: string;
  members: { userId: string; isManager: boolean }[];
}

export interface Client {
  id: string;
  name: string;
  currency: string;
  note: string | null;
  archived: boolean;
}

export interface Project {
  id: string;
  name: string;
  clientId: string | null;
  color: string;
  billable: boolean;
  isPublic: boolean;
  archived: boolean;
  /** True when the current user may manage this project (admin or project manager). */
  canManage: boolean;
}

export interface ProjectMember {
  userId: string;
  isManager: boolean;
}

export interface Task {
  id: string;
  projectId: string;
  name: string;
  done: boolean;
  archived: boolean;
}

export interface Tag {
  id: string;
  name: string;
  archived: boolean;
}

export type EntrySource = 'timer' | 'manual' | 'timesheet' | 'kiosk' | 'import';

export interface TimeEntry {
  id: string;
  description: string;
  projectId: string | null;
  taskId: string | null;
  tagIds: string[];
  billable: boolean;
  /** ISO timestamps (UTC). */
  startedAt: string;
  /** null while the timer runs. */
  endedAt: string | null;
  source: EntrySource;
}

/** A saved entry, plus your other entries whose time overlaps it (a warning, not an error). */
export interface SavedEntry extends TimeEntry {
  overlaps: TimeEntry[];
}

export interface TimerState {
  /** The running entry, or null. */
  entry: TimeEntry | null;
  /** The server's clock, so the browser can correct its own. */
  serverNow: string;
}

export interface TimesheetRow {
  projectId: string | null;
  taskId: string | null;
  /** Minutes per day, one number for each day of the week. */
  minutes: number[];
  /** Minutes per day that came from the timer or manual entries: a cell can't go below these. */
  lockedMinutes: number[];
}

export interface Timesheet {
  /** The seven days, "YYYY-MM-DD". */
  days: string[];
  rows: TimesheetRow[];
}

/** Every error response has this shape. */
export interface ApiErrorBody {
  error: string;
  message: string;
  issues?: { path: string; message: string }[];
}
