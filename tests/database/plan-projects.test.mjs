// Plan, Tasks & Projects: a project groups tasks, but a task needs no project.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

import { addMember, asUser, createDatabase, createUser, registerBusiness } from './harness.mjs';

describe('plan projects', () => {
  let db, owner, manager, staff, viewer, stranger, farm, other;

  const as = async (user, sql, params = []) => (await asUser(db, user.id, (tx) => tx.query(sql, params))).rows;
  const one = async (user, sql, params = []) => (await as(user, sql, params))[0];
  const project = (user, business, name, extra = {}) =>
    one(user, 'insert into plan.projects (business_id, name, status, goal_id) values ($1, $2, $3, $4) returning *', [business.id, name, extra.status ?? 'active', extra.goalId ?? null]);
  const task = (user, title, projectId = null, dueOn = null) =>
    one(user, 'insert into plan.tasks (business_id, title, project_id, due_on) values ($1, $2, $3, $4) returning *', [farm.id, title, projectId, dueOn]);

  before(async () => {
    db = await createDatabase();
    owner = await createUser(db, { name: 'Project Owner' });
    manager = await createUser(db, { name: 'Project Manager' });
    staff = await createUser(db, { name: 'Project Staff' });
    viewer = await createUser(db, { name: 'Project Viewer' });
    stranger = await createUser(db, { name: 'Project Stranger' });
    farm = await registerBusiness(db, owner.id, { name: 'Project Farm', industry: 'poultry' });
    other = await registerBusiness(db, stranger.id, { name: 'Other Project Farm', industry: 'poultry' });
    await addMember(db, owner.id, manager, farm.id, 'manager');
    await addMember(db, owner.id, staff, farm.id, 'staff');
    await addMember(db, owner.id, viewer, farm.id, 'viewer');
  });

  test('owners and managers run projects; staff and viewers only see them', async () => {
    const built = await project(manager, farm, 'New layer house');
    assert.equal(built.created_by, manager.id);
    await assert.rejects(project(staff, farm, 'Staff project'), /row-level security/);
    await assert.rejects(project(viewer, farm, 'Viewer project'), /row-level security/);
    assert.equal((await as(viewer, 'select id from plan.projects where id = $1', [built.id])).length, 1);
    assert.equal((await as(stranger, 'select id from plan.projects where id = $1', [built.id])).length, 0);
    await as(staff, `update plan.projects set name = 'Renamed' where id = $1`, [built.id]);
    assert.equal((await one(owner, 'select name from plan.projects where id = $1', [built.id])).name, 'New layer house', 'staff cannot rename a project');
  });

  test('a task stands alone unless it is put in a project', async () => {
    const alone = await task(staff, 'Collect eggs');
    assert.equal(alone.project_id, null);
    const house = await project(owner, farm, 'Fence the paddock');
    const post = await task(staff, 'Buy fence posts', house.id);
    assert.equal(post.project_id, house.id);
    await as(staff, 'update plan.tasks set project_id = null where id = $1', [post.id]);
    assert.equal((await one(owner, 'select project_id from plan.tasks where id = $1', [post.id])).project_id, null, 'a task can leave its project');
  });

  test("a task cannot join another business's project", async () => {
    const theirs = await project(stranger, other, 'Their project');
    await assert.rejects(task(owner, 'Sneaky', theirs.id), /violates foreign key|row-level security/);
  });

  test('a closed project takes no new tasks, and a cancelled one needs a reason', async () => {
    await assert.rejects(project(owner, farm, 'No reason', { status: 'cancelled' }), /Say why/);
    const done = await project(owner, farm, 'Finished work', { status: 'completed' });
    await assert.rejects(task(staff, 'Late addition', done.id), /closed/);
  });

  test('progress counts the project’s tasks, leaving out cancelled ones', async () => {
    const vaccinate = await project(owner, farm, 'Vaccinate flock B');
    const a = await task(staff, 'Order vaccine', vaccinate.id, '2000-01-01');
    const b = await task(staff, 'Book the vet', vaccinate.id);
    const c = await task(staff, 'Mistake', vaccinate.id);
    await as(staff, `update plan.tasks set status = 'completed' where id = $1`, [b.id]);
    await as(staff, `update plan.tasks set status = 'cancelled' where id = $1`, [c.id]);
    const row = await one(viewer, 'select * from plan.project_progress($1) where project_id = $2', [farm.id, vaccinate.id]);
    assert.deepEqual(
      { total: row.total_tasks, done: row.done_tasks, open: row.open_tasks, overdue: row.overdue_tasks },
      { total: 2, done: 1, open: 1, overdue: 1 },
    );
    assert.ok(a.id);
    assert.equal((await as(stranger, 'select * from plan.project_progress($1)', [farm.id])).length, 0, 'outsiders see nothing');
  });
});
