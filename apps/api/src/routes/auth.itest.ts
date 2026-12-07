import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp, type TestContext } from '../test/setup.ts';

let t: TestContext;
before(async () => (t = await setupTestApp()));
beforeEach(async () => t.reset());
after(async () => t.close());

test('login sets an httpOnly session cookie and /me returns the user', async () => {
  await t.createUser('ana@firma.rs');

  const res = await t.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email: 'ANA@firma.rs', password: 'test password 123' },
  });

  assert.equal(res.statusCode, 200);
  const sid = res.cookies.find((c) => c.name === 'sid');
  assert.ok(sid?.httpOnly);
  assert.equal(sid?.sameSite, 'Lax');
  assert.equal(res.json().passwordHash, undefined);

  const me = await t.app.inject({ url: '/api/auth/me', headers: { cookie: `sid=${sid!.value}` } });
  assert.equal(me.json().email, 'ana@firma.rs');
});

test('wrong password and unknown email give the same answer', async () => {
  await t.createUser('ana@firma.rs');

  const wrong = await t.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email: 'ana@firma.rs', password: 'nope' },
  });
  const unknown = await t.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email: 'nobody@firma.rs', password: 'nope' },
  });

  assert.equal(wrong.statusCode, 401);
  assert.deepEqual(wrong.json(), unknown.json());
});

test('protected routes need a session', async () => {
  const res = await t.app.inject({ url: '/api/projects' });

  assert.equal(res.statusCode, 401);
  assert.equal(res.json().error, 'unauthorized');
});

test('an unknown API route is a 404 in our error shape', async () => {
  const res = await t.app.inject({ url: '/api/no-such-route' });

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.json(), { error: 'not_found', message: 'No such API route' });
});

test('logout ends the session', async () => {
  await t.createUser('ana@firma.rs');
  const cookie = await t.login('ana@firma.rs');

  await t.app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } });

  const me = await t.app.inject({ url: '/api/auth/me', headers: { cookie } });
  assert.equal(me.statusCode, 401);
});

test('10 failed logins lock the email for a while', async () => {
  await t.createUser('ana@firma.rs');
  for (let i = 0; i < 10; i++) {
    await t.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'ana@firma.rs', password: 'wrong' },
    });
  }

  const res = await t.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email: 'ana@firma.rs', password: 'test password 123' },
  });

  assert.equal(res.statusCode, 429);
});

test('deactivating a user ends their sessions immediately', async () => {
  await t.createUser('boss@firma.rs', 'admin');
  const ana = await t.createUser('ana@firma.rs');
  const admin = await t.login('boss@firma.rs');
  const anaCookie = await t.login('ana@firma.rs');

  await t.app.inject({
    method: 'PATCH',
    url: `/api/users/${ana.id}`,
    headers: { cookie: admin },
    payload: { active: false },
  });

  const me = await t.app.inject({ url: '/api/auth/me', headers: { cookie: anaCookie } });
  assert.equal(me.statusCode, 401);
});

test('changing your password logs out your other devices, not this one', async () => {
  await t.createUser('ana@firma.rs');
  const laptop = await t.login('ana@firma.rs');
  const phone = await t.login('ana@firma.rs');

  const res = await t.app.inject({
    method: 'POST',
    url: '/api/auth/password',
    headers: { cookie: laptop },
    payload: { currentPassword: 'test password 123', newPassword: 'a brand new password' },
  });

  assert.equal(res.statusCode, 204);
  assert.equal(
    (await t.app.inject({ url: '/api/auth/me', headers: { cookie: laptop } })).statusCode,
    200,
  );
  assert.equal(
    (await t.app.inject({ url: '/api/auth/me', headers: { cookie: phone } })).statusCode,
    401,
  );
});
