import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

// OWASP's minimum for Argon2id: 19 MiB of memory, 2 passes, 1 lane (~100 ms per hash).
// Stored inside every hash, so they can be raised later without breaking old hashes.
const memory = 19456; // in KiB
const passes = 2;
const parallelism = 1;

// The standard (PHC) format uses base64 without the trailing '=' padding.
const toBase64 = (bytes: Buffer) => bytes.toString('base64').replace(/=+$/, '');

/** Returns "$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>", everything needed to verify later. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await argon2Async('argon2id', {
    message: password,
    nonce: salt,
    memory,
    passes,
    parallelism,
    tagLength: 32,
  });
  const settings = `m=${memory},t=${passes},p=${parallelism}`;
  return ['', 'argon2id', 'v=19', settings, toBase64(salt), toBase64(hash)].join('$');
}

const phc = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const match = phc.exec(stored);
  if (!match) return false;
  const [, m, t, p, salt, hash] = match;
  const expected = Buffer.from(hash, 'base64');
  const actual = await argon2Async('argon2id', {
    message: password,
    nonce: Buffer.from(salt, 'base64'),
    memory: Number(m),
    passes: Number(t),
    parallelism: Number(p),
    tagLength: expected.length,
  });
  // Constant-time comparison: how long it takes doesn't reveal how many bytes matched.
  return timingSafeEqual(actual, expected);
}

/** Verified against when the email doesn't exist, so "no such user" takes as long as "wrong password". */
export const dummyHash = hashPassword('dummy password, never matches');
