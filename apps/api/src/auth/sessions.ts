import { createHash, randomBytes } from 'node:crypto';
import type { Redis } from 'ioredis';

/** 30 days, renewed on every request: you stay logged in while you keep using the app. */
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

// Redis stores a hash of the token, never the token itself: a Redis dump can't be used to log in.
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const sessionKey = (tokenHash: string) => `session:${tokenHash}`;
const userSessionsKey = (userId: string) => `user-sessions:${userId}`;

/** Creates a session and returns the token that goes into the cookie. */
export async function createSession(redis: Redis, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = sha256(token);
  await redis
    .multi()
    .set(sessionKey(tokenHash), userId, 'EX', SESSION_TTL_SECONDS)
    .sadd(userSessionsKey(userId), tokenHash)
    .expire(userSessionsKey(userId), SESSION_TTL_SECONDS)
    .exec();
  return token;
}

/** Returns the session's user id (and extends the session), or null if it doesn't exist. */
export async function readSession(redis: Redis, token: string): Promise<string | null> {
  const userId = await redis.getex(sessionKey(sha256(token)), 'EX', SESSION_TTL_SECONDS);
  // Keep the per-user list alive as long as its longest session, so "log out everywhere" finds it.
  if (userId) await redis.expire(userSessionsKey(userId), SESSION_TTL_SECONDS);
  return userId;
}

export async function deleteSession(redis: Redis, token: string): Promise<void> {
  const tokenHash = sha256(token);
  const userId = await redis.getdel(sessionKey(tokenHash));
  if (userId) await redis.srem(userSessionsKey(userId), tokenHash);
}

/** "Log out everywhere": used on deactivation and password change. */
export async function deleteUserSessions(
  redis: Redis,
  userId: string,
  exceptToken?: string,
): Promise<void> {
  const keep = exceptToken ? sha256(exceptToken) : null;
  const hashes = (await redis.smembers(userSessionsKey(userId))).filter((h) => h !== keep);
  if (hashes.length === 0) return;
  await redis
    .multi()
    .del(...hashes.map(sessionKey))
    .srem(userSessionsKey(userId), ...hashes)
    .exec();
}
