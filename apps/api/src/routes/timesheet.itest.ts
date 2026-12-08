import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp, type TestContext } from '../test/setup.ts';

let t: TestContext;
let ana: string;
let projectId: string;

before(async () => (t = await setupTestApp()));
beforeEach(async () => {
  await t.reset();
  await t.createUser('boss@firma.rs', 'admin');
  await t.createUser('ana@firma.rs'); // time zone Europe/Belgrade, weeks start on Monday
  const admin = await t.login('boss@firma.rs');
  ana = await t.login('ana@firma.rs');
  const project = await call(admin, 'POST', '/projects', { name: 'Backend' });
  projectId = project.json().id;
});
after(async () => t.close());

function call(
  cookie: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  url: string,
  payload?: object,
) {
  return t.app.inject({ method, url: `/api${url}`, headers: { cookie }, payload });
}

/** Adds a manual entry on the Backend project. Times are UTC. */
function track(startedAt: string, endedAt: string) {
  return call(ana, 'POST', '/time-entries', { projectId, startedAt, endedAt });
}

async function week(date: string) {
  return (await call(ana, 'GET', `/timesheet?week=${date}`)).json();
}

test('the week runs Monday to Sunday in your time zone', async () => {
  await track('2026-12-08T08:00:00Z', '2026-12-08T09:30:00Z'); // Tue 09:00-10:30 in Belgrade
  await track('2026-12-13T22:30:00Z', '2026-12-13T23:00:00Z'); // Sun 23:30 in Belgrade
  await track('2026-12-13T23:30:00Z', '2026-12-14T00:00:00Z'); // already Mon 00:30 in Belgrade

  const sheet = await week('2026-12-10'); // any day of the week works
  assert.equal(sheet.days[0], '2026-12-07');
  assert.equal(sheet.days[6], '2026-12-13');
  assert.deepEqual(sheet.rows[0].minutes, [0, 90, 0, 0, 0, 0, 30]);

  await call(ana, 'PATCH', '/auth/me', { weekStart: 7 });
  assert.equal((await week('2026-12-10')).days[0], '2026-12-06'); // now Sunday to Saturday
});

test('a cell holds the difference; timer time is never touched', async () => {
  await track('2026-12-08T08:00:00Z', '2026-12-08T09:30:00Z'); // 90 min on Tuesday

  const set = (minutes: number) =>
    call(ana, 'PUT', '/timesheet/cell', { date: '2026-12-08', projectId, minutes });

  assert.equal((await set(120)).statusCode, 204);
  let row = (await week('2026-12-08')).rows[0];
  assert.equal(row.minutes[1], 120);
  assert.equal(row.lockedMinutes[1], 90);

  await set(100); // the same timesheet entry shrinks
  row = (await week('2026-12-08')).rows[0];
  assert.equal(row.minutes[1], 100);

  await set(90); // back to only the tracked time: the timesheet entry is gone
  const entries = (
    await call(ana, 'GET', '/time-entries?from=2026-12-07T00:00:00Z&to=2026-12-14T00:00:00Z')
  ).json();
  assert.deepEqual(
    entries.map((e: { source: string }) => e.source),
    ['manual'],
  );

  const tooLow = await set(60);
  assert.equal(tooLow.statusCode, 400);
});

test('a new cell creates a timesheet entry at local midnight', async () => {
  await call(ana, 'PUT', '/timesheet/cell', { date: '2026-12-09', projectId, minutes: 45 });
  const [entry] = (
    await call(ana, 'GET', '/time-entries?from=2026-12-07T00:00:00Z&to=2026-12-14T00:00:00Z')
  ).json();
  assert.equal(entry.source, 'timesheet');
  assert.equal(entry.startedAt, '2026-12-08T23:00:00.000Z'); // midnight in Belgrade
  assert.equal(entry.endedAt, '2026-12-08T23:45:00.000Z');
  assert.deepEqual(entry.overlaps, undefined); // lists don't carry overlaps
});

test('the week with the daylight saving change is 167 hours long', async () => {
  await track('2026-03-29T21:30:00Z', '2026-03-29T21:45:00Z'); // Sun 23:30 CEST: this week
  await track('2026-03-29T22:30:00Z', '2026-03-29T22:45:00Z'); // Mon 00:30 CEST: next week

  const sheet = await week('2026-03-25');
  assert.deepEqual(sheet.rows[0].minutes, [0, 0, 0, 0, 0, 0, 15]);
});

test('you choose your own time zone and week start', async () => {
  const bad = await call(ana, 'PATCH', '/auth/me', { timezone: 'Mars/Olympus' });
  assert.equal(bad.json().issues[0].message, 'Unknown time zone');
  const me = (
    await call(ana, 'PATCH', '/auth/me', { timezone: 'America/New_York', weekStart: 7 })
  ).json();
  assert.equal(me.timezone, 'America/New_York');
  assert.equal(me.weekStart, 7);
});

test('the timesheet needs a project', async () => {
  const res = await call(ana, 'PUT', '/timesheet/cell', { date: '2026-12-08', minutes: 30 });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().issues[0].path, 'projectId');
});
