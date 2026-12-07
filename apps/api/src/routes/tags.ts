import { createTagInput, updateTagInput } from '@tt/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { requireAdmin } from '../auth/permissions.ts';
import { tags } from '../db/schema/index.ts';
import type { Deps } from '../deps.ts';
import { notFound } from '../errors.ts';
import { idParams } from './params.ts';

const tagColumns = { id: tags.id, name: tags.name, archived: tags.archived };

export async function tagRoutes(app: FastifyInstance, { db }: Deps) {
  app.get('/tags', async () => db.select(tagColumns).from(tags).orderBy(tags.name));

  // Anyone may create a tag (they're lightweight labels); only admins rename or archive.
  app.post('/tags', async (request, reply) => {
    const input = createTagInput.parse(request.body);
    const [tag] = await db.insert(tags).values(input).returning(tagColumns);
    return reply.code(201).send(tag);
  });

  app.patch('/tags/:id', async (request) => {
    requireAdmin(request.user);
    const { id } = idParams.parse(request.params);
    const input = updateTagInput.parse(request.body);
    const [tag] = await db.update(tags).set(input).where(eq(tags.id, id)).returning(tagColumns);
    if (!tag) throw notFound('Tag not found');
    return tag;
  });
}
