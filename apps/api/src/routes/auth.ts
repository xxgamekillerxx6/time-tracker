import type { CookieSerializeOptions } from '@fastify/cookie';
import { changePasswordInput, loginInput, preferencesInput } from '@tt/shared';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { SESSION_COOKIE, userColumns } from '../auth/authenticate.ts';
import { dummyHash, hashPassword, verifyPassword } from '../auth/password.ts';
import {
  createSession,
  deleteSession,
  deleteUserSessions,
  SESSION_TTL_SECONDS,
} from '../auth/sessions.ts';
import { users } from '../db/schema/index.ts';
import type { Deps } from '../deps.ts';
import { HttpError } from '../errors.ts';

const cookieOptions: CookieSerializeOptions = {
  httpOnly: true, // page JavaScript can't read it, so an XSS bug can't steal the session
  sameSite: 'lax', // not sent with cross-site POSTs: blocks CSRF
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production (dev is plain http)
  path: '/',
  maxAge: SESSION_TTL_SECONDS,
};

const MAX_FAILED_LOGINS = 10;
const LOCKOUT_SECONDS = 15 * 60;

/** Public: no session needed. */
export async function loginRoutes(app: FastifyInstance, { db, redis }: Deps) {
  app.post('/auth/login', async (request, reply) => {
    const { email, password } = loginInput.parse(request.body);

    const failKey = `login-fail:${email}`;
    if (Number(await redis.get(failKey)) >= MAX_FAILED_LOGINS) {
      throw new HttpError(429, 'too_many_attempts', 'Too many failed logins. Try again later.');
    }

    const [row] = await db
      .select({ ...userColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(sql`lower(${users.email})`, email));
    // Always check a hash, even for unknown emails, so timing doesn't reveal who has an account.
    const passwordOk = await verifyPassword(password, row?.passwordHash ?? (await dummyHash));

    if (!row || !passwordOk || !row.active) {
      await redis.multi().incr(failKey).expire(failKey, LOCKOUT_SECONDS).exec();
      // One message for every case: never reveal whether the email exists.
      throw new HttpError(401, 'invalid_credentials', 'Invalid email or password');
    }

    await redis.del(failKey);
    reply.setCookie(SESSION_COOKIE, await createSession(redis, row.id), cookieOptions);
    const { passwordHash: _, ...user } = row;
    return user;
  });

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await deleteSession(redis, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.code(204).send();
  });
}

/** Protected: the current user's own account. */
export async function accountRoutes(app: FastifyInstance, { db, redis }: Deps) {
  app.get('/auth/me', async (request) => request.user);

  app.patch('/auth/me', async (request) => {
    const input = preferencesInput.parse(request.body);
    if (Object.keys(input).length === 0) return request.user;
    const [user] = await db
      .update(users)
      .set(input)
      .where(eq(users.id, request.user.id))
      .returning(userColumns);
    return user;
  });

  app.post('/auth/password', async (request, reply) => {
    const { currentPassword, newPassword } = changePasswordInput.parse(request.body);
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, request.user.id));
    if (!row?.passwordHash || !(await verifyPassword(currentPassword, row.passwordHash))) {
      throw new HttpError(400, 'wrong_password', 'Current password is incorrect');
    }

    await db
      .update(users)
      .set({ passwordHash: await hashPassword(newPassword) })
      .where(eq(users.id, request.user.id));
    // Log out every other device; this one stays logged in.
    await deleteUserSessions(redis, request.user.id, request.cookies[SESSION_COOKIE]);
    return reply.code(204).send();
  });
}
