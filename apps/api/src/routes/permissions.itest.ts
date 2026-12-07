import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp, type TestContext } from '../test/setup.ts';

let t: TestContext;
let admin: string;
let ana: string;
let anaId: string;
let marko: string;
let markoId: string;

before(async () => (t = await setupTestApp()));
beforeEach(async () => {
  await t.reset();
  await t.createUser('boss@firma.rs', 'admin');
  anaId = (await t.createUser('ana@firma.rs')).id;
  markoId = (await t.createUser('marko@firma.rs')).id;
  admin = await t.login('boss@firma.rs');
  ana = await t.login('ana@firma.rs');
  marko = await t.login('marko@firma.rs');
});
after(async () => t.close());

const as = (cookie: string) => ({ cookie });

async function createProject(isPublic: boolean) {
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/projects',
    headers: as(admin),
    payload: { name: isPublic ? 'Public' : 'Secret', isPublic },
  });
  return res.json().id as string;
}

test('only admins create clients', async () => {
  const byUser = await t.app.inject({
    method: 'POST',
    url: '/api/clients',
    headers: as(ana),
    payload: { name: 'Acme' },
  });
  const byAdmin = await t.app.inject({
    method: 'POST',
    url: '/api/clients',
    headers: as(admin),
    payload: { name: 'Acme' },
  });

  assert.equal(byUser.statusCode, 403);
  assert.equal(byAdmin.statusCode, 201);
  assert.equal(byAdmin.json().currency, 'EUR');
});

test('a duplicate name is a 409, invalid input a 400 with field details', async () => {
  const payload = { name: 'Acme' };
  await t.app.inject({ method: 'POST', url: '/api/clients', headers: as(admin), payload });

  const dup = await t.app.inject({
    method: 'POST',
    url: '/api/clients',
    headers: as(admin),
    payload,
  });
  const bad = await t.app.inject({
    method: 'POST',
    url: '/api/clients',
    headers: as(admin),
    payload: { name: 'X', currency: 'euro' },
  });

  assert.equal(dup.statusCode, 409);
  assert.equal(bad.statusCode, 400);
  assert.equal(bad.json().issues[0].path, 'currency');
});

test('private projects are invisible to non-members', async () => {
  const secret = await createProject(false);
  await createProject(true);

  const list = await t.app.inject({ url: '/api/projects', headers: as(ana) });
  const members = await t.app.inject({ url: `/api/projects/${secret}/members`, headers: as(ana) });

  assert.deepEqual(
    list.json().map((p: { name: string }) => p.name),
    ['Public'],
  );
  assert.equal(members.statusCode, 404);
});

test('a project manager adds tasks and members, but cannot make managers', async () => {
  const project = await createProject(false);
  await t.app.inject({
    method: 'PUT',
    url: `/api/projects/${project}/members/${markoId}`,
    headers: as(admin),
    payload: { isManager: true },
  });

  const task = await t.app.inject({
    method: 'POST',
    url: `/api/projects/${project}/tasks`,
    headers: as(marko),
    payload: { name: 'Backend' },
  });
  const addMember = await t.app.inject({
    method: 'PUT',
    url: `/api/projects/${project}/members/${anaId}`,
    headers: as(marko),
    payload: {},
  });
  const promote = await t.app.inject({
    method: 'PUT',
    url: `/api/projects/${project}/members/${anaId}`,
    headers: as(marko),
    payload: { isManager: true },
  });

  assert.equal(task.statusCode, 201);
  assert.equal(addMember.statusCode, 204);
  assert.equal(promote.statusCode, 403);

  // Ana is now a member, so the private project shows up for her, without manage rights.
  const list = await t.app.inject({ url: '/api/projects', headers: as(ana) });
  assert.deepEqual(list.json()[0], {
    id: project,
    name: 'Secret',
    clientId: null,
    color: '#3b82f6',
    billable: true,
    isPublic: false,
    archived: false,
    canManage: false,
  });
});

test('a regular member cannot add tasks', async () => {
  const project = await createProject(true);

  const res = await t.app.inject({
    method: 'POST',
    url: `/api/projects/${project}/tasks`,
    headers: as(ana),
    payload: { name: 'Sneaky' },
  });

  assert.equal(res.statusCode, 403);
});

test('an admin cannot lock themselves out', async () => {
  const me = await t.app.inject({ url: '/api/auth/me', headers: as(admin) });

  const res = await t.app.inject({
    method: 'PATCH',
    url: `/api/users/${me.json().id}`,
    headers: as(admin),
    payload: { role: 'user' },
  });

  assert.equal(res.statusCode, 400);
});

test('an invalid id in the URL is a 400, not a server error', async () => {
  const res = await t.app.inject({ url: '/api/projects/not-a-uuid/tasks', headers: as(admin) });

  assert.equal(res.statusCode, 400);
});

test('renaming a project does not reset its other fields', async () => {
  const project = await createProject(false);

  const res = await t.app.inject({
    method: 'PATCH',
    url: `/api/projects/${project}`,
    headers: as(admin),
    payload: { name: 'Renamed' },
  });

  assert.equal(res.json().name, 'Renamed');
  assert.equal(res.json().isPublic, false);
});
