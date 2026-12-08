import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp, type TestContext } from '../test/setup.ts';

let t: TestContext;
let admin: string;
let ana: string;
let marko: string;

before(async () => (t = await setupTestApp()));
beforeEach(async () => {
  await t.reset();
  await t.createUser('boss@firma.rs', 'admin');
  await t.createUser('ana@firma.rs');
  await t.createUser('marko@firma.rs');
  admin = await t.login('boss@firma.rs');
  ana = await t.login('ana@firma.rs');
  marko = await t.login('marko@firma.rs');
});
after(async () => t.close());

/** One request as the user with this cookie. */
function call(
  cookie: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
) {
  return t.app.inject({ method, url: `/api${url}`, headers: { cookie }, payload });
}

async function createProject(fields: object = {}) {
  const res = await call(admin, 'POST', '/projects', { name: 'Backend', ...fields });
  return res.json().id as string;
}

test('starting a timer stops the running one at the same instant', async () => {
  const first = (await call(ana, 'POST', '/timer/start', { description: 'Email' })).json();
  const second = await call(ana, 'POST', '/timer/start', { description: 'Code review' });
  assert.equal(second.statusCode, 201);

  const entries = (
    await call(ana, 'GET', `/time-entries?from=2000-01-01T00:00:00Z&to=2000-03-01T00:00:00Z`)
  ).json();
  assert.deepEqual(entries, []); // the range filter works

  const timer = (await call(ana, 'GET', '/timer')).json();
  assert.equal(timer.entry.description, 'Code review');
  assert.ok(timer.serverNow);

  const stopped = (await call(ana, 'POST', '/timer/stop')).json();
  assert.equal(stopped.id, second.json().id);
  const res = await call(ana, 'PATCH', `/time-entries/${first.id}`, {});
  assert.equal(res.json().endedAt, second.json().startedAt); // no gap, no overlap
  assert.deepEqual(res.json().overlaps, []);
});

test('two tabs starting at once never leave two running timers', async () => {
  const results = await Promise.all(
    Array.from({ length: 5 }, () => call(ana, 'POST', '/timer/start', {})),
  );
  for (const r of results) assert.ok([201, 409].includes(r.statusCode), r.body);
  const timer = (await call(ana, 'GET', '/timer')).json();
  assert.ok(timer.entry);
});

test('stopping with no timer running is a 404', async () => {
  const res = await call(ana, 'POST', '/timer/stop');
  assert.equal(res.statusCode, 404);
});

test('project and task are optional; billable follows the project', async () => {
  const noProject = (await call(ana, 'POST', '/timer/start', {})).json();
  assert.equal(noProject.projectId, null);
  assert.equal(noProject.billable, false);

  const projectId = await createProject({ billable: true });
  const withProject = (await call(ana, 'POST', '/timer/start', { projectId })).json();
  assert.equal(withProject.billable, true);

  const overridden = (
    await call(ana, 'POST', '/timer/start', { projectId, billable: false })
  ).json();
  assert.equal(overridden.billable, false);
});

test('a task must belong to the project, and archived things are refused', async () => {
  const projectId = await createProject();
  const otherId = await createProject({ name: 'Frontend' });
  const task = (
    await call(admin, 'POST', `/projects/${otherId}/tasks`, { name: 'Login page' })
  ).json();

  const wrongProject = await call(ana, 'POST', '/timer/start', { projectId, taskId: task.id });
  assert.equal(wrongProject.statusCode, 400);
  const noProject = await call(ana, 'POST', '/timer/start', { taskId: task.id });
  assert.equal(noProject.json().message, 'Pick a project for this task');

  await call(admin, 'PATCH', `/projects/${projectId}`, { archived: true });
  const archived = await call(ana, 'POST', '/timer/start', { projectId });
  assert.equal(archived.json().message, 'This project is archived');

  const tag = (await call(ana, 'POST', '/tags', { name: 'meeting' })).json();
  await call(admin, 'PATCH', `/tags/${tag.id}`, { archived: true });
  const archivedTag = await call(ana, 'POST', '/timer/start', { tagIds: [tag.id] });
  assert.equal(archivedTag.statusCode, 400);
});

test("a private project you're not on looks like it doesn't exist", async () => {
  const projectId = await createProject({ isPublic: false });
  await call(admin, 'POST', `/projects/${projectId}/tasks`, { name: 'Hidden task' });
  assert.deepEqual((await call(ana, 'GET', '/tasks')).json(), []); // not in the picker either
  assert.equal((await call(admin, 'GET', '/tasks')).json().length, 1);
  const res = await call(ana, 'POST', '/timer/start', { projectId });
  assert.equal(res.statusCode, 404);
});

test('manual entries: the end must be after the start, overlaps are reported', async () => {
  const backwards = await call(ana, 'POST', '/time-entries', {
    startedAt: '2026-12-08T10:00:00Z',
    endedAt: '2026-12-08T09:00:00Z',
  });
  assert.equal(backwards.statusCode, 400);
  assert.equal(backwards.json().issues[0].path, 'endedAt');

  const first = (
    await call(ana, 'POST', '/time-entries', {
      description: 'Standup',
      startedAt: '2026-12-08T09:00:00Z',
      endedAt: '2026-12-08T10:00:00Z',
    })
  ).json();
  assert.equal(first.source, 'manual');

  const overlapping = await call(ana, 'POST', '/time-entries', {
    startedAt: '2026-12-08T09:30:00Z',
    endedAt: '2026-12-08T11:00:00Z',
  });
  assert.equal(overlapping.statusCode, 201); // allowed, with a warning
  assert.deepEqual(
    overlapping.json().overlaps.map((e: { description: string }) => e.description),
    ['Standup'],
  );

  const touching = await call(ana, 'POST', '/time-entries', {
    startedAt: '2026-12-08T11:00:00Z',
    endedAt: '2026-12-08T12:00:00Z',
  });
  assert.deepEqual(touching.json().overlaps, []); // ending at 11:00 and starting at 11:00 is fine
});

test('editing checks the entry as it will be, and replaces tags', async () => {
  const tag = (await call(ana, 'POST', '/tags', { name: 'meeting' })).json();
  const entry = (
    await call(ana, 'POST', '/time-entries', {
      startedAt: '2026-12-08T09:00:00Z',
      endedAt: '2026-12-08T10:00:00Z',
      tagIds: [tag.id, tag.id],
    })
  ).json();
  assert.deepEqual(entry.tagIds, [tag.id]); // duplicates are dropped

  const endBeforeStart = await call(ana, 'PATCH', `/time-entries/${entry.id}`, {
    startedAt: '2026-12-08T11:00:00Z',
  });
  assert.equal(endBeforeStart.json().message, 'The end must be after the start');

  const edited = (
    await call(ana, 'PATCH', `/time-entries/${entry.id}`, { description: 'Planning', tagIds: [] })
  ).json();
  assert.equal(edited.description, 'Planning');
  assert.deepEqual(edited.tagIds, []);

  const running = (await call(ana, 'POST', '/timer/start', {})).json();
  const future = await call(ana, 'PATCH', `/time-entries/${running.id}`, {
    startedAt: '2099-01-01T00:00:00Z',
  });
  assert.equal(future.statusCode, 400);
});

test("you can't see, edit or delete someone else's entries", async () => {
  const entry = (await call(ana, 'POST', '/timer/start', { description: 'Secret' })).json();

  assert.equal((await call(marko, 'PATCH', `/time-entries/${entry.id}`, {})).statusCode, 404);
  assert.equal((await call(marko, 'DELETE', `/time-entries/${entry.id}`)).statusCode, 404);
  assert.equal((await call(marko, 'GET', '/timer')).json().entry, null);

  assert.equal((await call(ana, 'DELETE', `/time-entries/${entry.id}`)).statusCode, 204);
  assert.equal((await call(ana, 'GET', '/timer')).json().entry, null);
});

test('a list covers at most 92 days', async () => {
  const tooLong = await call(
    ana,
    'GET',
    '/time-entries?from=2026-01-01T00:00:00Z&to=2026-12-01T00:00:00Z',
  );
  assert.equal(tooLong.statusCode, 400);
});
