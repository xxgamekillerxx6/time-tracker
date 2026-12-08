import cookie from '@fastify/cookie';
import type { User } from '@tt/shared';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { authenticate } from '../auth/authenticate.ts';
import type { Deps } from '../deps.ts';
import { HttpError, notFound } from '../errors.ts';
import { accountRoutes, loginRoutes } from './auth.ts';
import { clientRoutes } from './clients.ts';
import { entryRoutes } from './entries.ts';
import { groupRoutes } from './groups.ts';
import { liveChannel, liveRoutes } from './live.ts';
import { projectRoutes } from './projects.ts';
import { tagRoutes } from './tags.ts';
import { timesheetRoutes } from './timesheet.ts';
import { userRoutes } from './users.ts';

/** Changes under these URLs are changes to someone's time. */
const TIME_URLS = ['/api/timer', '/api/time-entries', '/api/timesheet'];

/** Every /api route except the health checks. */
export async function apiRoutes(app: FastifyInstance, { db, redis }: Deps) {
  // Pass on only what children need: the options object also carries `prefix: '/api'`,
  // and handing that down would prefix every child again (/api/api/...).
  const deps: Deps = { db, redis };
  await app.register(cookie);
  app.decorateRequest('user', null as unknown as User);
  app.setErrorHandler(errorHandler);
  // Unknown /api URLs get our error shape too, instead of Fastify's default one.
  app.setNotFoundHandler(() => {
    throw notFound('No such API route');
  });

  await app.register(loginRoutes, deps);

  // Everything registered in here requires a valid session.
  await app.register(async (protectedApp) => {
    protectedApp.addHook('preHandler', async (request) => {
      request.user = await authenticate(request, deps);
    });
    // Every successful change to your time tells your other tabs and devices to reload.
    protectedApp.addHook('onResponse', async (request, reply) => {
      const changedTime =
        request.method !== 'GET' && TIME_URLS.some((url) => request.url.startsWith(url));
      if (changedTime && reply.statusCode < 400) {
        await redis.publish(liveChannel(request.user.id), 'changed');
      }
    });
    await protectedApp.register(accountRoutes, deps);
    await protectedApp.register(userRoutes, deps);
    await protectedApp.register(groupRoutes, deps);
    await protectedApp.register(clientRoutes, deps);
    await protectedApp.register(projectRoutes, deps);
    await protectedApp.register(tagRoutes, deps);
    await protectedApp.register(entryRoutes, deps);
    await protectedApp.register(timesheetRoutes, deps);
    await protectedApp.register(liveRoutes, deps);
  });
}

/** Turns every thrown error into one JSON shape: { error, message, issues? }. */
function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof HttpError) {
    return reply.code(error.status).send({ error: error.code, message: error.message });
  }
  if (error instanceof ZodError) {
    return reply.code(400).send({
      error: 'validation',
      message: 'Some fields are invalid',
      issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  // Postgres error codes. Drizzle wraps the driver's error, so look in `cause`.
  const pgCode = (error.cause as { code?: string } | undefined)?.code;
  if (pgCode === '23505') {
    return reply.code(409).send({ error: 'conflict', message: 'That already exists' });
  }
  if (pgCode === '23503') {
    return reply
      .code(400)
      .send({ error: 'invalid_reference', message: 'Something it points to does not exist' });
  }
  // Fastify's own client errors: malformed JSON, wrong content type, ...
  if (error.statusCode && error.statusCode < 500) {
    return reply.code(error.statusCode).send({ error: 'bad_request', message: error.message });
  }
  request.log.error(error);
  return reply.code(500).send({ error: 'internal', message: 'Something went wrong' });
}
