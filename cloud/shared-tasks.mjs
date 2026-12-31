// Only the verified session supplies uid. No access to either user's workspace.
function fail(message, status = 400) {
  throw Object.assign(Error(message), { status });
}
function field(value, max) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    /[\p{Cc}\p{Bidi_Control}]/u.test(value)
  )
    fail('Check the length and characters in your entry.');
  return value.trim();
}
const member = '(owner=? OR peer=?)';
const capacity = '(SELECT count(*) FROM task_links WHERE ' + member + ' AND (active=1 OR expires>?))<20';
const live = 'link IN (SELECT id FROM task_links WHERE active=1 AND ' + member + ')';
export async function sharedTasks(db, uid, input, now = Date.now()) {
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args);
  const { action, id } = input || {};
  if (action === 'list') {
    const [links, tasks] = await db.batch([
      stmt(
        `SELECT id,owner=? AS host,CASE WHEN owner=? THEN peer_label ELSE owner_label END AS name,
 active,expires,CASE WHEN owner=? THEN code END AS code FROM task_links
 WHERE ${member} AND (active=1 OR expires>?) ORDER BY active DESC,expires DESC`,
        uid,
        uid,
        uid,
        uid,
        uid,
        now,
      ),
      stmt(
        `SELECT id,link,sender=? AS sent,title,due,status,version,history,updated FROM shared_tasks
 WHERE ${live} AND (status NOT IN ('Done','Declined','Cancelled') OR id IN (
 SELECT id FROM shared_tasks WHERE ${live} AND status IN ('Done','Declined','Cancelled') ORDER BY updated DESC,id LIMIT 100
 )) ORDER BY updated DESC,id`,
        uid,
        uid,
        uid,
        uid,
        uid,
      ),
    ]);
    return {
      links: links.results,
      tasks: tasks.results.map((t) => ({ ...t, history: JSON.parse(t.history) })),
    };
  }
  async function change(sql, ...args) {
    const result = await stmt(sql, ...args).run();
    if (!result.meta.changes)
      fail(
        'This action is no longer available. Refresh to check the latest status or connection limits.',
        409,
      );
    return { ok: true };
  }
  if (action === 'invite') {
    const label = field(input.name, 40);
    await stmt('DELETE FROM task_links WHERE active=0 AND expires<=? AND owner=?', now, uid).run();
    return change(
      `INSERT INTO task_links(id,owner,owner_label,code,expires) SELECT ?,?,?,?,? WHERE ${capacity} AND NOT EXISTS(SELECT 1 FROM task_links WHERE owner=? AND active=0)`,
      crypto.randomUUID(),
      uid,
      label,
      crypto.randomUUID().replaceAll('-', '').slice(0, 20),
      now + 900000,
      uid,
      uid,
      now,
      uid,
    );
  }
  if (action === 'join') {
    return change(
      `UPDATE task_links SET peer=?,peer_label=?,code=NULL WHERE code=? AND owner<>? AND expires>? AND peer IS NULL AND ${capacity}`,
      uid,
      field(input.name, 40),
      field(input.code, 20).toLowerCase(),
      uid,
      now,
      uid,
      uid,
      now,
    );
  }
  field(id, 36);
  if (action === 'approve')
    return change(
      'UPDATE task_links SET active=1 WHERE id=? AND owner=? AND active=0 AND peer IS NOT NULL AND expires>?',
      id,
      uid,
      now,
    );
  if (action === 'disconnect' || action === 'withdraw')
    return change(
      'DELETE FROM task_links WHERE id=? AND active=? AND ' + member,
      id,
      action === 'disconnect' ? 1 : 0,
      uid,
      uid,
    );
  const { due } = input;
  if (action === 'create' || action === 'reschedule') {
    if (
      !(action === 'create' && due === null) &&
      (!Number.isSafeInteger(due) || due <= now || due > now + 315576000000)
    )
      fail('Choose a future reminder within ten years.');
  }
  if (action === 'create') {
    const taskId = field(input.taskId, 36);
    if (!/^[0-9a-f-]{36}$/.test(taskId)) fail('Invalid task ID.');
    const title = field(input.title, 200);
    return change(
      `INSERT OR IGNORE INTO shared_tasks(id,link,sender,title,due,status,history,updated)
 SELECT ?,?,?,?,?,'Assigned',?,? FROM task_links WHERE id=? AND active=1 AND ${member}
 AND (SELECT count(*) FROM shared_tasks WHERE link=? AND sender=? AND status NOT IN ('Done','Declined','Cancelled'))<50`,
      taskId,
      id,
      uid,
      title,
      due,
      JSON.stringify([{ action: 'Assigned', at: now, due }]),
      now,
      id,
      uid,
      uid,
      id,
      uid,
    );
  }
  const { version } = input;
  if (!Number.isSafeInteger(version)) fail('Refresh this task.');
  const task = await stmt(
    `SELECT sender,status,history,due FROM shared_tasks WHERE id=? AND version=? AND ${live}`,
    id,
    version,
    uid,
    uid,
  ).first();
  if (!task) fail('Task changed. Refresh and try again.', 409);
  const sent = task.sender === uid;
  const allowed = sent
    ? ['Cancelled']
    : {
        Assigned: ['Accepted', 'In progress', 'Done', 'Declined', 'reschedule'],
        Accepted: ['In progress', 'Done', 'Declined', 'reschedule'],
        'In progress': ['Done', 'reschedule'],
        Done: ['Reopened'],
        Reopened: ['In progress', 'Done', 'reschedule'],
      }[task.status] || [];
  if (
    !allowed.includes(action) ||
    ['Declined', 'Cancelled'].includes(task.status) ||
    (sent && task.status === 'Done')
  )
    fail('That status change is unavailable.', 403);
  const move = action === 'reschedule';
  const history = JSON.parse(task.history);
  history.push({ action: move ? 'Rescheduled' : action, at: now, ...(move ? { due } : {}) });
  return change(
    `UPDATE shared_tasks SET status=?,due=?,history=?,updated=?,version=version+1 WHERE id=? AND version=? AND ${live}`,
    move ? task.status : action,
    move ? due : task.due,
    JSON.stringify(history.slice(-30)),
    now,
    id,
    version,
    uid,
    uid,
  );
}
export async function sharedTasksRoute(request, env, uid, readLimited) {
  if (request.method !== 'POST') fail('Use POST.', 405);
  const bytes = await readLimited(request, 4096);
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    fail('Invalid request.');
  }
  return Response.json(await sharedTasks(env.DB, uid, data));
}
