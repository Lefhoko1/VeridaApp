// Records, People & Business Resources: staff, whose pay only owners and managers see, and assets.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

import { addMember, asUser, createDatabase, createUser, registerBusiness } from './harness.mjs';

describe('people and resources', () => {
  let db, owner, manager, staff, viewer, stranger, farm;

  const as = async (user, sql, params = []) => (await asUser(db, user.id, (tx) => tx.query(sql, params))).rows;
  const one = async (user, sql, params = []) => (await as(user, sql, params))[0];
  const hire = (user, name, extra = {}) =>
    one(user, `insert into operations.staff (business_id, full_name, job_title, pay_amount, pay_period) values ($1, $2, 'Farm hand', $3, $4) returning *`, [farm.id, name, extra.pay ?? 2500, extra.period ?? 'month']);
  const asset = (user, name, extra = {}) =>
    one(user, `insert into operations.assets (business_id, name, kind, purchase_value, keeper_id) values ($1, $2, $3, 12000, $4) returning *`, [farm.id, name, extra.kind ?? 'equipment', extra.keeperId ?? null]);

  before(async () => {
    db = await createDatabase();
    owner = await createUser(db, { name: 'People Owner' });
    manager = await createUser(db, { name: 'People Manager' });
    staff = await createUser(db, { name: 'People Staff' });
    viewer = await createUser(db, { name: 'People Viewer' });
    stranger = await createUser(db, { name: 'People Stranger' });
    farm = await registerBusiness(db, owner.id, { name: 'People Farm', industry: 'poultry' });
    await registerBusiness(db, stranger.id, { name: 'Other People Farm', industry: 'poultry' });
    await addMember(db, owner.id, manager, farm.id, 'manager');
    await addMember(db, owner.id, staff, farm.id, 'staff');
    await addMember(db, owner.id, viewer, farm.id, 'viewer');
  });

  test('owners and managers keep the staff list; nobody else sees pay', async () => {
    const thabo = await hire(manager, '  Thabo  ');
    assert.equal(thabo.full_name, 'Thabo');
    await assert.rejects(hire(staff, 'Self hire'), /row-level security/);
    for (const user of [staff, viewer, stranger]) {
      assert.equal((await as(user, 'select id from operations.staff where id = $1', [thabo.id])).length, 0);
    }
    assert.equal((await as(owner, 'select id from operations.staff where id = $1', [thabo.id])).length, 1);
  });

  test('pay needs both an amount and a period; leaving sets the end date', async () => {
    await assert.rejects(one(owner, `insert into operations.staff (business_id, full_name, pay_amount) values ($1, 'Half pay', 100) returning *`, [farm.id]), /check constraint/);
    const lesedi = await hire(owner, 'Lesedi');
    await as(owner, `update operations.staff set status = 'left' where id = $1`, [lesedi.id]);
    assert.ok((await one(owner, 'select end_on from operations.staff where id = $1', [lesedi.id])).end_on);
    await assert.rejects(as(owner, 'delete from operations.staff where id = $1', [lesedi.id]), /permission denied/);
  });

  test('assets are seen by everyone who sees records, and changed by owners and managers', async () => {
    const keeper = await hire(owner, 'Keeper');
    const tractor = await asset(manager, 'Tractor', { kind: 'vehicle', keeperId: keeper.id });
    assert.equal((await as(viewer, 'select name from operations.assets where id = $1', [tractor.id]))[0]?.name, 'Tractor');
    assert.equal((await as(staff, 'select name from operations.assets where id = $1', [tractor.id])).length, 1);
    await assert.rejects(asset(staff, 'Staff drill'), /row-level security/);
    assert.equal((await as(stranger, 'select id from operations.assets where id = $1', [tractor.id])).length, 0);
    await assert.rejects(as(owner, `update operations.assets set status = 'disposed' where id = $1`, [tractor.id]), /check constraint/, 'a disposal needs its date');
    await as(owner, `update operations.assets set status = 'disposed', disposed_on = '2026-12-01' where id = $1`, [tractor.id]);
  });
});
