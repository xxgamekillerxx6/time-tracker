import { createUserInput, updateUserInput } from '@tt/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { userColumns } from '../auth/authenticate.ts';
import { hashPassword } from '../auth/password.ts';
import { requireAdmin } from '../auth/permissions.ts';
import { deleteUserSessions } from '../auth/sessions.ts';
import { users } from '../db/schema/index.ts';
import type { Deps } from '../deps.ts';
import { badRequest, notFound } from '../errors.ts';
import { idParams } from './params.ts';

export async function userRoutes(app: FastifyInstance, { db, redis }: Deps) {
  // Everyone may list users: needed to pick project members and group members.
  app.get('/users', async () => db.select(userColumns).from(users).orderBy(users.name));

  app.post('/users', async (request, reply) => {
    requireAdmin(request.user);
    const { password, ...input } = createUserInput.parse(request.body);
    const [user] = await db
      .insert(users)
      .values({ ...input, passwordHash: await hashPassword(password) })
      .returning(userColumns);
    return reply.code(201).send(user);
  });

  app.patch('/users/:id', async (request) => {
    requireAdmin(request.user);
    const { id } = idParams.parse(request.params);
    const { password, ...input } = updateUserInput.parse(request.body);

    // An admin locking themselves out leaves nobody able to fix it.
    if (id === request.user.id && (input.active === false || input.role === 'user')) {
      throw badRequest("You can't remove your own admin access or deactivate yourself");
    }

    const [user] = await db
      .update(users)
      .set({ ...input, ...(password && { passwordHash: await hashPassword(password) }) })
      .where(eq(users.id, id))
      .returning(userColumns);
    if (!user) throw notFound('User not found');

    // Deactivated or password reset by an admin: end all their sessions now.
    if (input.active === false || password) await deleteUserSessions(redis, id);
    return user;
  });
}
