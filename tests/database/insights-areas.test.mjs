// Insights in four areas: breakdowns, sales and customers, resources and the plan, each counted
// as the caller, so row-level security decides what is seen.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

import { activityTypeId, addMember, asUser, createDatabase, createUser, recordActivity, registerBusiness } from './harness.mjs';

describe('insights areas', () => {
  let db, owner, staff, stranger, shop;

  const as = async (user, sql, params = []) => (await asUser(db, user.id, (tx) => tx.query(sql, params))).rows;
  const one = async (user, sql, params = []) => (await as(user, sql, params))[0];
  const sale = (user, item, amount, extra = {}) =>
    one(
      user,
      `insert into records.sales_transactions (business_id, occurred_on, item_name, category, quantity, unit_price, customer_id, product_id)
       values ($1, $2, $3, $4, 1, $5, $6, $7) returning id`,
      [shop.id, extra.on ?? '2026-11-10', item, extra.category ?? 'Egg sales', amount, extra.customerId ?? null, extra.productId ?? null],
    );
  const expense = (user, description, amount, category, supplierId = null) =>
    one(
      user,
      `insert into records.expenses (business_id, occurred_on, category, description, amount, certainty, supplier_id)
       values ($1, '2026-11-12', $2, $3, $4, 'recorded', $5) returning id`,
      [shop.id, category, description, amount, supplierId],
    );
  const breakdown = (user, dimension) =>
    as(user, `select label, total::float8 as total, entries from analytics.breakdown($1, '2026-11-01', '2026-11-30', $2)`, [shop.id, dimension]);

  before(async () => {
    db = await createDatabase();
    owner = await createUser(db, { name: 'Insight Owner' });
    staff = await createUser(db, { name: 'Insight Staff' });
    stranger = await createUser(db, { name: 'Insight Stranger' });
    shop = await registerBusiness(db, owner.id, { name: 'Insight Farm', industry: 'poultry' });
    await registerBusiness(db, stranger.id, { name: 'Other Insight Farm', industry: 'poultry' });
    await addMember(db, owner.id, staff, shop.id, 'staff');

    const kgosi = await one(owner, `insert into records.customers (business_id, name) values ($1, 'Mma Kgosi') returning id`, [shop.id]);
    const neo = await one(owner, `insert into records.customers (business_id, name) values ($1, 'Neo') returning id`, [shop.id]);
    const tray = await one(owner, `insert into records.products (business_id, kind, name, unit, selling_price) values ($1, 'product', 'Egg tray', 'tray', 50) returning id`, [shop.id]);
    await one(owner, `insert into records.customers (business_id, name) values ($1, 'Old customer') returning id`, [shop.id]).then((old) =>
      sale(owner, 'Eggs', 10, { on: '2026-09-01', customerId: old.id }),
    );
    await sale(owner, 'Eggs', 100, { customerId: kgosi.id, productId: tray.id });
    await sale(owner, 'Eggs', 50, { customerId: kgosi.id, productId: tray.id });
    await sale(owner, 'Manure', 30, { customerId: neo.id, category: 'Other sales' });
    await sale(owner, 'Manure', 20);
    const voided = await sale(owner, 'Voided', 999);
    await as(owner, `select records.void_sale($1, 'Mistake')`, [voided.id]);

    const mill = await one(owner, `insert into records.suppliers (business_id, name) values ($1, 'Feed Mill') returning id`, [shop.id]);
    await expense(owner, 'Layer mash', 300, 'Feed', mill.id);
    await expense(owner, 'Grower mash', 100, 'Feed', mill.id);
    await expense(owner, 'Electricity', 80, 'Utilities');

    const collected = await activityTypeId(db, 'poultry', 'eggs_collected');
    await asUser(db, owner.id, async (tx) => {
      await recordActivity(tx, shop.id, collected, '2026-11-05', 300);
      await recordActivity(tx, shop.id, collected, '2026-11-06', 280);
    });
  });

  test('breaks totals down by product, customer, category, supplier and activity, leaving out voids', async () => {
    assert.deepEqual(await breakdown(owner, 'product'), [
      { label: 'Egg tray', total: 150, entries: 2 },
      { label: 'Manure', total: 50, entries: 2 },
    ]);
    assert.deepEqual(await breakdown(owner, 'customer'), [
      { label: 'Mma Kgosi', total: 150, entries: 2 },
      { label: 'Neo', total: 30, entries: 1 },
    ]);
    assert.deepEqual((await breakdown(owner, 'sale_category')).map((row) => row.label), ['Egg sales', 'Other sales']);
    assert.deepEqual(await breakdown(owner, 'expense_category'), [
      { label: 'Feed', total: 400, entries: 2 },
      { label: 'Utilities', total: 80, entries: 1 },
    ]);
    assert.deepEqual(await breakdown(owner, 'supplier'), [{ label: 'Feed Mill', total: 400, entries: 2 }]);
    const [activity] = await breakdown(owner, 'activity');
    assert.equal(activity.total, 580);
    assert.equal(activity.entries, 2);
    await assert.rejects(breakdown(owner, 'nonsense'), /Unknown breakdown/);
  });

  test('summarises sales and customers in the period', async () => {
    const summary = await one(owner, `select sales_count, average_sale::float8 as average_sale, customers_buying, repeat_customers, new_customers, sales_without_customer from analytics.sales_summary($1, '2026-11-01', '2026-11-30')`, [shop.id]);
    assert.deepEqual(summary, { sales_count: 4, average_sale: 50, customers_buying: 2, repeat_customers: 1, new_customers: 2, sales_without_customer: 1 });
  });

  test('sums stock, assets and staff, hiding staff from those who may not see them', async () => {
    await as(owner, `insert into records.products (business_id, kind, name, unit, selling_price, track_stock, reorder_level, cost_price) values ($1, 'product', 'Feed bag', 'bag', 400, true, 5, 300)`, [shop.id]);
    await as(owner, `insert into operations.assets (business_id, name, kind, purchase_value, current_value, condition) values ($1, 'Incubator', 'equipment', 9000, 6000, 'poor')`, [shop.id]);
    await as(owner, `insert into operations.staff (business_id, full_name, pay_amount, pay_period) values ($1, 'Thabo', 2500, 'month')`, [shop.id]);

    const mine = await one(owner, `select stocked_items, out_of_stock_items, assets_in_use, assets_value::float8 as assets_value, assets_needing_attention, active_staff, monthly_pay::float8 as monthly_pay from analytics.resource_summary($1)`, [shop.id]);
    assert.deepEqual(mine, { stocked_items: 1, out_of_stock_items: 1, assets_in_use: 1, assets_value: 6000, assets_needing_attention: 1, active_staff: 1, monthly_pay: 2500 });

    const theirs = await one(staff, 'select active_staff, monthly_pay, assets_in_use from analytics.resource_summary($1)', [shop.id]);
    assert.deepEqual(theirs, { active_staff: null, monthly_pay: null, assets_in_use: 1 });

    await as(owner, `insert into operations.staff (business_id, full_name, pay_amount, pay_period) values ($1, 'Casual', 150, 'day')`, [shop.id]);
    assert.equal((await one(owner, 'select monthly_pay from analytics.resource_summary($1)', [shop.id])).monthly_pay, null, 'mixed pay periods give no monthly total');
  });

  test('reports where the plan stands', async () => {
    await as(owner, `insert into plan.tasks (business_id, title, status, due_on, blocker_reason) values ($1, 'Late job', 'not_started', '2020-01-01', null), ($1, 'Stuck job', 'blocked', null, 'Waiting on parts')`, [shop.id]);
    const plan = await one(owner, 'select open_tasks, overdue_tasks, blocked_tasks, active_projects, last_review_on from analytics.plan_summary($1)', [shop.id]);
    assert.deepEqual(plan, { open_tasks: 2, overdue_tasks: 1, blocked_tasks: 1, active_projects: 0, last_review_on: null });
  });

  test('another business sees nothing', async () => {
    await assert.rejects(breakdown(stranger, 'product'), /permission/i);
    await assert.rejects(one(stranger, 'select * from analytics.resource_summary($1)', [shop.id]), /permission/i);
    await assert.rejects(one(stranger, 'select * from analytics.plan_summary($1)', [shop.id]), /permission/i);
  });
});
