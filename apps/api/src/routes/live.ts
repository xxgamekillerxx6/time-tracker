import type { WebSocket } from '@fastify/websocket';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';

/** The Redis channel that carries "your time changed" for one user, to every API process. */
export const liveChannel = (userId: string) => `live:${userId}`;

/**
 * GET /api/live opens a WebSocket. The server sends "changed" whenever your time changes
 * (in any tab, on any device), and the browser reloads what it shows. No data travels over it,
 * so the normal API and its permission checks stay the only way to read anything.
 */
export async function liveRoutes(app: FastifyInstance, { redis }: Deps) {
  // A Redis connection in subscribe mode can't run other commands, so it gets its own.
  const subscriber = redis.duplicate();
  /** Channel → the sockets open on THIS process. */
  const sockets = new Map<string, Set<WebSocket>>();

  subscriber.on('message', (channel, message) => {
    for (const socket of sockets.get(channel) ?? []) socket.send(message);
  });
  app.addHook('onClose', async () => {
    subscriber.disconnect();
  });

  app.get('/live', { websocket: true }, async (socket, request) => {
    const channel = liveChannel(request.user.id);
    const isFirst = !sockets.has(channel);
    if (isFirst) sockets.set(channel, new Set());
    sockets.get(channel)!.add(socket);

    socket.on('close', () => {
      const open = sockets.get(channel);
      open?.delete(socket);
      if (open?.size === 0) {
        sockets.delete(channel);
        // During shutdown the connection may already be closed; there's nothing left to undo then.
        subscriber.unsubscribe(channel).catch(() => {});
      }
    });
    if (isFirst) await subscriber.subscribe(channel);
    socket.send('ready');
  });
}
