import { createClientInput, updateClientInput } from '@tt/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { requireAdmin } from '../auth/permissions.ts';
import { clients } from '../db/schema/index.ts';
import type { Deps } from '../deps.ts';
import { notFound } from '../errors.ts';
import { idParams } from './params.ts';

const clientColumns = {
  id: clients.id,
  name: clients.name,
  currency: clients.currency,
  note: clients.note,
  archived: clients.archived,
};

export async function clientRoutes(app: FastifyInstance, { db }: Deps) {
  app.get('/clients', async () => db.select(clientColumns).from(clients).orderBy(clients.name));

  app.post('/clients', async (request, reply) => {
    requireAdmin(request.user);
    const input = createClientInput.parse(request.body);
    const [client] = await db.insert(clients).values(input).returning(clientColumns);
    return reply.code(201).send(client);
  });

  app.patch('/clients/:id', async (request) => {
    requireAdmin(request.user);
    const { id } = idParams.parse(request.params);
    const input = updateClientInput.parse(request.body);
    const [client] = await db
      .update(clients)
      .set(input)
      .where(eq(clients.id, id))
      .returning(clientColumns);
    if (!client) throw notFound('Client not found');
    return client;
  });
}
