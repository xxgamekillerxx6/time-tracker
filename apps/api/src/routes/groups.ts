import { groupInput, memberInput, type Group } from '@tt/shared';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { requireAdmin } from '../auth/permissions.ts';
import { userGroupMembers, userGroups } from '../db/schema/index.ts';
import type { Deps } from '../deps.ts';
import { notFound } from '../errors.ts';
import { idParams, memberParams } from './params.ts';

export async function groupRoutes(app: FastifyInstance, { db }: Deps) {
  app.get('/groups', async (): Promise<Group[]> => {
    // Two simple queries, joined in JavaScript: easier to read than one clever SQL query.
    const groups = await db
      .select({ id: userGroups.id, name: userGroups.name })
      .from(userGroups)
      .orderBy(userGroups.name);
    const members = await db.select().from(userGroupMembers);
    return groups.map((g) => ({
      ...g,
      members: members
        .filter((m) => m.groupId === g.id)
        .map((m) => ({ userId: m.userId, isManager: m.isManager })),
    }));
  });

  app.post('/groups', async (request, reply) => {
    requireAdmin(request.user);
    const input = groupInput.parse(request.body);
    const [group] = await db
      .insert(userGroups)
      .values(input)
      .returning({ id: userGroups.id, name: userGroups.name });
    return reply.code(201).send({ ...group, members: [] });
  });

  app.patch('/groups/:id', async (request) => {
    requireAdmin(request.user);
    const { id } = idParams.parse(request.params);
    const input = groupInput.parse(request.body);
    const [group] = await db
      .update(userGroups)
      .set(input)
      .where(eq(userGroups.id, id))
      .returning({ id: userGroups.id, name: userGroups.name });
    if (!group) throw notFound('Group not found');
    return group;
  });

  app.delete('/groups/:id', async (request, reply) => {
    requireAdmin(request.user);
    const { id } = idParams.parse(request.params);
    await db.delete(userGroups).where(eq(userGroups.id, id)); // members cascade
    return reply.code(204).send();
  });

  // PUT = "make it so": adds the member, or updates isManager if already a member.
  app.put('/groups/:id/members/:userId', async (request, reply) => {
    requireAdmin(request.user);
    const { id, userId } = memberParams.parse(request.params);
    const { isManager } = memberInput.parse(request.body ?? {});
    await db
      .insert(userGroupMembers)
      .values({ groupId: id, userId, isManager })
      .onConflictDoUpdate({
        target: [userGroupMembers.groupId, userGroupMembers.userId],
        set: { isManager },
      });
    return reply.code(204).send();
  });

  app.delete('/groups/:id/members/:userId', async (request, reply) => {
    requireAdmin(request.user);
    const { id, userId } = memberParams.parse(request.params);
    await db
      .delete(userGroupMembers)
      .where(and(eq(userGroupMembers.groupId, id), eq(userGroupMembers.userId, userId)));
    return reply.code(204).send();
  });
}
