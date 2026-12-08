// Types only (erased at runtime): adds `request.cookies` to Fastify's request type.
import type {} from '@fastify/cookie';
import type { User } from '@tt/shared';
import { eq } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { Deps } from '../deps.ts';
import { users } from '../db/schema/index.ts';
import { unauthorized } from '../errors.ts';
import { readSession } from './sessions.ts';

export const SESSION_COOKIE = 'sid';

declare module 'fastify' {
  interface FastifyRequest {
    /** The logged-in user. Set by `authenticate`; only read it inside protected routes. */
    user: User;
  }
}

/** The user fields that are safe to send to the browser. Never the password hash. */
export const userColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  active: users.active,
  timezone: users.timezone,
  weekStart: users.weekStart,
};

/** Finds the logged-in user from the session cookie, or throws 401. */
export async function authenticate(request: FastifyRequest, { db, redis }: Deps): Promise<User> {
  const token = request.cookies[SESSION_COOKIE];
  const userId = token ? await readSession(redis, token) : null;
  if (!userId) throw unauthorized();

  // Read the user on every request, so a deactivation or role change applies immediately.
  const [user] = await db.select(userColumns).from(users).where(eq(users.id, userId));
  if (!user?.active) throw unauthorized();
  return user;
}
