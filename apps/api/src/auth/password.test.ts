import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from './password.ts';

test('a hashed password verifies, a wrong one does not', async () => {
  const stored = await hashPassword('correct horse battery staple');

  assert.equal(await verifyPassword('correct horse battery staple', stored), true);
  assert.equal(await verifyPassword('correct horse battery stapler', stored), false);
});

test('the same password hashes differently each time (random salt)', async () => {
  const a = await hashPassword('same password');
  const b = await hashPassword('same password');

  assert.notEqual(a, b);
  assert.match(a, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
});

test('a malformed stored hash never verifies', async () => {
  assert.equal(await verifyPassword('anything', 'not-a-hash'), false);
});
