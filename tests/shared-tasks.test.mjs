import { database } from './shared-task-db.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedTasks } from '../cloud/shared-tasks.mjs';
const now = Date.now();
function setup() {
  const db = database();
  return (uid, action = 'list', args = {}, time = now) => sharedTasks(db, uid, { action, ...args }, time);
}
async function pair(call) {
  await call('a', 'invite', { name: 'Alex' });
  const [{ id, code }] = (await call('a')).links;
  await call('b', 'join', { code, name: 'Lee' });
  await call('a', 'approve', { id });
  return id;
}
test('private, expiring, single-use code and explicit confirmation', async () => {
  const c = setup();
  await c('a', 'invite', { name: 'Alex' });
  const [{ id, code }] = (await c('a')).links;
  assert.deepEqual(await c('b'), { links: [], tasks: [] });
  await assert.rejects(c('a', 'join', { name: 'A', code }));
  await assert.rejects(c('b', 'join', { name: 'B', code }, now + 900000));
  await c('b', 'join', { name: 'B', code });
  await assert.rejects(c('c', 'join', { name: 'C', code }));
  await assert.rejects(c('b', 'approve', { id }));
  await assert.rejects(c('a', 'create', { id, taskId: crypto.randomUUID(), title: 'Groceries', due: null }));
  await assert.rejects(c('a', 'approve', { id }, now + 900000));
});
test('two-way assignment, status and time history, stale writes, disconnect', async () => {
  const c = setup(),
    link = await pair(c);
  const id = crypto.randomUUID(),
    create = { id: link, title: 'Buy groceries', due: now + 100000, taskId: id };
  await c('a', 'create', create);
  await assert.rejects(c('a', 'create', create));
  assert.equal((await c('b')).tasks[0].sent, 0);
  const change = (actor, action, version) => c(actor, action, { id, version, due: now + 200000 });
  await assert.rejects(change('a', 'Done', 1));
  await assert.rejects(change('b', 'Cancelled', 1));
  await change('b', 'Accepted', 1);
  await assert.rejects(change('b', 'Done', 1));
  await change('b', 'reschedule', 2);
  await change('b', 'In progress', 3);
  await change('b', 'Done', 4);
  const [t] = (await c('a')).tasks;
  assert.equal(t.due, now + 200000);
  assert.deepEqual(
    t.history.map((h) => h.action),
    ['Assigned', 'Accepted', 'Rescheduled', 'In progress', 'Done'],
  );
  await change('b', 'Reopened', 5);
  await change('a', 'Cancelled', 6);
  await assert.rejects(change('b', 'Done', 7));
  const other = crypto.randomUUID();
  await c('b', 'create', { ...create, taskId: other, due: null });
  await c('a', 'Declined', { id: other, version: 1 });
  assert.equal((await c('b')).tasks.find((x) => x.id === other).status, 'Declined');
  await assert.rejects(c('b', 'withdraw', { id: link }));
  await c('b', 'disconnect', { id: link });
  assert.deepEqual((await c('a')).tasks, []);
  await assert.rejects(c('a', 'create', { ...create, taskId: crypto.randomUUID() }));
});
test('strangers cannot read, create, update or disconnect and invalid data is rejected', async () => {
  const c = setup(),
    id = await pair(c);
  const input = { id, taskId: crypto.randomUUID(), title: 'Private', due: null };
  await assert.rejects(c('a', 'create', { ...input, due: now - 1 }));
  await assert.rejects(c('a', 'create', { ...input, title: ' ' }));
  await assert.rejects(c('c', 'create', input));
  await c('b', 'create', input);
  assert.deepEqual(await c('c'), { links: [], tasks: [] });
  await assert.rejects(c('c', 'Done', { id: input.taskId, version: 1 }));
  await assert.rejects(c('c', 'disconnect', { id }));
});
test('the Worker requires authentication and ignores claimed user IDs', async () => {
  const { route } = await import('../cloud/worker.mjs');
  const env = { DB: database() };
  const call = (token, body) =>
    route(
      new Request('https://sync.example/shared-tasks', {
        method: 'POST',
        headers: token ? { Authorization: 'Bearer ' + token } : {},
        body: JSON.stringify(body),
      }),
      env,
      async (token) => token,
    );
  await assert.rejects(call(null, { action: 'list' }), { status: 401 });
  await call('a', { action: 'invite', name: 'Alex' });
  assert.deepEqual(await (await call('b', { action: 'list', uid: 'a' })).json(), { links: [], tasks: [] });
  await assert.rejects(call('b', { action: 'invite', name: 'a'.repeat(5000) }), { status: 413 });
});
