import { z } from 'zod';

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

// ---------- response shapes (what the API sends back) ----------

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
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

/** Every error response has this shape. */
export interface ApiErrorBody {
  error: string;
  message: string;
  issues?: { path: string; message: string }[];
}
