import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { WebSocket } from '@fastify/websocket';
import { setupTestApp, type TestContext } from '../test/setup.ts';

let t: TestContext;
let ana: string;
let marko: string;

before(async () => (t = await setupTestApp()));
beforeEach(async () => {
  await t.reset();
  await t.createUser('ana@firma.rs');
  await t.createUser('marko@firma.rs');
  ana = await t.login('ana@firma.rs');
  marko = await t.login('marko@firma.rs');
});
after(async () => t.close());

/** Opens /api/live and collects every message it receives. */
async function connect(cookie: string) {
  const messages: string[] = [];
  const socket: WebSocket = await t.app.injectWS('/api/live', { headers: { cookie } });
  socket.on('message', (data: Buffer) => messages.push(data.toString()));
  await waitFor(() => messages.includes('ready'));
  return { socket, messages };
}

async function waitFor(condition: () => boolean, ms = 2000) {
  const until = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > until) throw new Error('timed out');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

test('the live socket needs a session', async () => {
  await assert.rejects(t.app.injectWS('/api/live'));
});

test('a change in one tab reaches your other tabs, not other people', async () => {
  const anaTab = await connect(ana);
  const markoTab = await connect(marko);

  await t.app.inject({ method: 'POST', url: '/api/timer/start', headers: { cookie: ana } });
  await waitFor(() => anaTab.messages.includes('changed'));

  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(markoTab.messages, ['ready']);

  anaTab.socket.terminate();
  markoTab.socket.terminate();
});

test('reading and failed changes send nothing', async () => {
  const tab = await connect(ana);
  await t.app.inject({ method: 'GET', url: '/api/timer', headers: { cookie: ana } });
  await t.app.inject({ method: 'POST', url: '/api/timer/stop', headers: { cookie: ana } }); // 404
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(tab.messages, ['ready']);
  tab.socket.terminate();
});
