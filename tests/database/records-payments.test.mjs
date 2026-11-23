// Records Module Developer Change Request v1.0: payments apart from sales and expenses, refunds,
// balances, customers and suppliers, currency, measures, custom activities and idempotency.
// The scenarios of section 9 are tested as written.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

import { addMember, asUser, createDatabase, createUser, kpis, registerBusiness } from './harness.mjs';

describe('records payments', () => {
  let db, owner, staff, viewer, stranger, shop, other;

  const as = async (user, sql, params = []) => (await asUser(db, user.id, (tx) => tx.query(sql, params))).rows;
  const one = async (user, sql, params = []) => (await as(user, sql, params))[0];
  const sale = (total, user = owner) =>
    one(user, `insert into records.sales_transactions (business_id, occurred_on, item_name, category, quantity, unit_price)
               values ($1, current_date, 'Egg trays', 'Egg sales', 1, $2) returning *`, [shop.id, total]);
  const expense = (amount, extra = {}) =>
    one(owner, `insert into records.expenses (business_id, occurred_on, category, description, amount, quantity, unit)
                values ($1, current_date, 'Feed', 'Layer mash', $2, $3, $4) returning *`, [shop.id, amount, extra.quantity ?? null, extra.unit ?? null]);
  const pay = (fields, user = owner) => {
    const row = { business_id: shop.id, occurred_on: new Date().toISOString().slice(0, 10), method: 'Cash', ...fields };
    const columns = Object.keys(row);
    return one(user, `insert into records.payments (${columns.join(', ')}) values (${columns.map((_, i) => `$${i + 1}`).join(', ')}) returning *`, Object.values(row));
  };
  const saleBalance = (id) => one(viewer, 'select paid::float, refunded::float, outstanding::float from records.sale_balances where sale_id = $1', [id]);
  const expenseBalance = (id) => one(viewer, 'select paid::float, refunded::float, outstanding::float from records.expense_balances where expense_id = $1', [id]);
  const today = () => new Date().toISOString().slice(0, 10);

  before(async () => {
    db = await createDatabase();
    owner = await createUser(db, { name: 'Shop Owner' });
    staff = await createUser(db, { name: 'Shop Staff' });
    viewer = await createUser(db, { name: 'Shop Viewer' });
    stranger = await createUser(db, { name: 'Stranger' });
    shop = await registerBusiness(db, owner.id, { name: 'Payments Farm', industry: 'poultry' });
    other = await registerBusiness(db, stranger.id, { name: 'Elsewhere', industry: 'poultry' });
    await addMember(db, owner.id, staff, shop.id, 'staff');
    await addMember(db, owner.id, viewer, shop.id, 'viewer');
  });

  describe('section 9 acceptance examples', () => {
    test('a sale paid in two instalments: received in full, nothing outstanding, one sale and two payments', async () => {
      const s = await sale(1000);
      await pay({ sale_id: s.id, amount: 600 }, staff);
      await pay({ sale_id: s.id, amount: 400, method: 'Mobile money' }, staff);
      assert.deepEqual(await saleBalance(s.id), { paid: 1000, refunded: 0, outstanding: 0 });
      assert.equal((await as(viewer, 'select id from records.payments where sale_id = $1', [s.id])).length, 2);
    });

    test('an unpaid sale: sales value counted, nothing received, all of it outstanding', async () => {
      const s = await sale(1000);
      assert.deepEqual(await saleBalance(s.id), { paid: 0, refunded: 0, outstanding: 1000 });
    });

    test('over-allocation is blocked: only the remaining balance can be paid', async () => {
      const s = await sale(1000);
      await pay({ sale_id: s.id, amount: 700 });
      await assert.rejects(pay({ sale_id: s.id, amount: 400 }), /Only BWP 300.00 remains/);
      assert.equal((await saleBalance(s.id)).outstanding, 300);
    });

    test('an expense paid in instalments: incurred in full, partly paid, the rest outstanding', async () => {
      const e = await expense(2000);
      await pay({ expense_id: e.id, amount: 500 });
      await pay({ expense_id: e.id, amount: 1000 });
      assert.deepEqual(await expenseBalance(e.id), { paid: 1500, refunded: 0, outstanding: 500 });
      const [{ direction }] = await as(viewer, 'select distinct direction from records.payments where expense_id = $1', [e.id]);
      assert.equal(direction, 'out');
    });

    test('an expense quantity is descriptive: five items for P500 is P500', async () => {
      const e = await expense(500, { quantity: 5, unit: 'items' });
      assert.equal(Number(e.amount), 500);
      assert.equal((await expenseBalance(e.id)).outstanding, 500);
    });

    test('a refund is its own transaction, the original stays, and net sales fall by it', async () => {
      const s = await sale(1000);
      const p = await pay({ sale_id: s.id, amount: 1000 });
      const refund = await pay({ sale_id: s.id, kind: 'refund', refund_of: p.id, amount: 200 });
      assert.equal(refund.direction, 'out');
      assert.equal(Number((await one(owner, 'select amount from records.payments where id = $1', [p.id])).amount), 1000, 'the original payment is unchanged');
      assert.deepEqual(await saleBalance(s.id), { paid: 1000, refunded: 200, outstanding: 0 });
      await assert.rejects(pay({ sale_id: s.id, kind: 'refund', refund_of: p.id, amount: 900 }), /can still be refunded/);
    });

    test('a standalone receipt such as a loan is classified, never counted as sales', async () => {
      await assert.rejects(pay({ amount: 5000 }), /check constraint/, 'a standalone payment needs a classification');
      const before = await kpis(db, owner.id, shop.id, today(), today());
      const loan = await pay({ amount: 5000, classification: 'loan', reference: 'CEDA' });
      assert.equal(loan.direction, 'in');
      const drawing = await pay({ amount: 300, classification: 'owner_drawing' });
      assert.equal(drawing.direction, 'out');
      const after = await kpis(db, owner.id, shop.id, today(), today());
      assert.equal(after.cash_received.value, before.cash_received.value, 'the loan is not sales money');
      assert.equal(after.revenue.value, before.revenue.value);
      assert.equal(after.cash_paid.value, before.cash_paid.value, 'a drawing is not an expense payment');
    });
  });

  test('measures report sales value apart from cash received, and costs incurred apart from cash paid (FIN-01, FIN-02)', async () => {
    const day = '2026-01-15';
    const s = await one(owner, `insert into records.sales_transactions (business_id, occurred_on, item_name, category, quantity, unit_price) values ($1, $2, 'Eggs', 'Egg sales', 10, 100) returning *`, [shop.id, day]);
    await pay({ sale_id: s.id, amount: 400, occurred_on: day });
    const e = await one(owner, `insert into records.expenses (business_id, occurred_on, category, description, amount) values ($1, $2, 'Feed', 'Mash', 600) returning *`, [shop.id, day]);
    await pay({ expense_id: e.id, amount: 250, occurred_on: day });
    await pay({ amount: 2000, classification: 'grant', occurred_on: day });
    const figures = await kpis(db, owner.id, shop.id, day, day);
    assert.equal(figures.revenue.value, 1000);
    assert.equal(figures.cash_received.value, 400, 'the grant is not sales money');
    assert.equal(figures.expenses.value, 600);
    assert.equal(figures.cash_paid.value, 250);
    assert.equal(figures.net_sales.value, 1000);
    assert.ok(figures.receivables.value >= 600);
    assert.ok(figures.payables.value >= 350);
  });

  test('a supplier refund reduces what was paid and is not a new expense (PAY-09)', async () => {
    const e = await expense(800);
    const p = await pay({ expense_id: e.id, amount: 800 });
    const back = await pay({ expense_id: e.id, kind: 'refund', refund_of: p.id, amount: 100 });
    assert.equal(back.direction, 'in');
    assert.deepEqual(await expenseBalance(e.id), { paid: 800, refunded: 100, outstanding: 0 });
    assert.equal(Number((await one(owner, 'select amount from records.expenses where id = $1', [e.id])).amount), 800);
  });

  test('two allocations together cannot exceed the balance (PAY-07)', async () => {
    const s = await sale(1000);
    const attempts = await Promise.allSettled([pay({ sale_id: s.id, amount: 700 }), pay({ sale_id: s.id, amount: 700 })]);
    assert.equal(attempts.filter((a) => a.status === 'fulfilled').length, 1);
    assert.equal((await saleBalance(s.id)).paid, 700);
  });

  test('payments are never edited, only voided with a reason, and a paid sale cannot be voided or cut below what was paid', async () => {
    const s = await sale(500);
    const p = await pay({ sale_id: s.id, amount: 300 });
    await assert.rejects(as(owner, 'update records.payments set amount = 100 where id = $1', [p.id]), /permission denied/);
    await assert.rejects(as(owner, `select records.void_sale($1, 'mistake')`, [s.id]), /payments on this sale first/);
    await assert.rejects(as(owner, 'update records.sales_transactions set unit_price = 100 where id = $1', [s.id]), /cannot be less than the 300.00/);
    await assert.rejects(as(staff, `select records.void_payment($1, 'wrong')`, [p.id]), /permission/i, 'staff cannot void');
    await assert.rejects(as(owner, `select records.void_payment($1, '')`, [p.id]), /Say why/);
    await as(owner, `select records.void_payment($1, 'Entered twice')`, [p.id]);
    assert.deepEqual(await saleBalance(s.id), { paid: 0, refunded: 0, outstanding: 500 });
    await as(owner, `select records.void_sale($1, 'mistake')`, [s.id]);
  });

  test('payments keep their record’s currency and are private to the business (FIN-07, section 11)', async () => {
    const s = await sale(100);
    const p = await pay({ sale_id: s.id, amount: 100 });
    assert.equal(p.currency, 'BWP');
    assert.equal(s.currency, 'BWP');
    await db.query(`update business.businesses set currency = 'ZAR' where id = $1`, [shop.id]);
    const later = await sale(50);
    assert.equal(later.currency, 'ZAR');
    assert.equal((await one(owner, 'select currency from records.sales_transactions where id = $1', [s.id])).currency, 'BWP', 'old records keep their currency');
    await db.query(`update business.businesses set currency = 'BWP' where id = $1`, [shop.id]);
    assert.deepEqual(await as(stranger, 'select id from records.payments where business_id = $1', [shop.id]), []);
    await assert.rejects(pay({ sale_id: later.id, amount: 1 }, viewer), /permission/);
    await assert.rejects(as(stranger, `insert into records.payments (business_id, sale_id, occurred_on, amount, method) values ($1, $2, current_date, 1, 'Cash')`, [other.id, s.id]), /could not be found in this business/);
  });

  test('payment methods are the standard ones plus those the owner adds (PAY-03)', async () => {
    await assert.rejects(pay({ amount: 10, classification: 'other_income', method: 'Barter' }), /payment method/);
    await assert.rejects(as(staff, `insert into records.payment_methods (business_id, name) values ($1, 'Barter')`, [shop.id]), /row-level security/);
    await as(owner, `insert into records.payment_methods (business_id, name) values ($1, 'Barter')`, [shop.id]);
    await pay({ amount: 10, classification: 'other_income', method: 'Barter' });
    const methods = (await as(viewer, 'select m from records.payment_method_options($1) m', [shop.id])).map((r) => r.m);
    assert.deepEqual(methods, ['Cash', 'Mobile money', 'Bank transfer', 'Card', 'Cheque', 'Barter']);
  });

  test('customers and suppliers are optional, and only from the same business (SAL-02, EXP-03)', async () => {
    const customer = await one(staff, `insert into records.customers (business_id, name, phone) values ($1, '  Mma Kgosi ', '') returning *`, [shop.id]);
    assert.equal(customer.name, 'Mma Kgosi');
    assert.equal(customer.phone, null);
    const s = await one(staff, `insert into records.sales_transactions (business_id, occurred_on, item_name, category, quantity, unit_price, customer_id) values ($1, current_date, 'Eggs', 'Egg sales', 1, 40, $2) returning *`, [shop.id, customer.id]);
    assert.equal(s.customer_id, customer.id);
    const theirs = await one(stranger, `insert into records.suppliers (business_id, name) values ($1, 'Theirs') returning id`, [other.id]);
    await assert.rejects(as(owner, `insert into records.expenses (business_id, occurred_on, category, description, amount, supplier_id) values ($1, current_date, 'Feed', 'x', 1, $2)`, [shop.id, theirs.id]), /foreign key/);
    await assert.rejects(as(viewer, `insert into records.customers (business_id, name) values ($1, 'No')`, [shop.id]), /row-level security/);
  });

  test('a record sent twice with its client id is made once (section 11)', async () => {
    const clientId = '3f6d2a52-3c1e-4bd4-9f6f-2c4f1d8a7b09';
    await as(owner, `insert into records.sales_transactions (business_id, occurred_on, item_name, category, quantity, unit_price, client_id) values ($1, current_date, 'Eggs', 'Egg sales', 1, 40, $2)`, [shop.id, clientId]);
    await assert.rejects(as(owner, `insert into records.sales_transactions (business_id, occurred_on, item_name, category, quantity, unit_price, client_id) values ($1, current_date, 'Eggs', 'Egg sales', 1, 40, $2)`, [shop.id, clientId]), /duplicate key/);
    const paymentClient = '4f6d2a52-3c1e-4bd4-9f6f-2c4f1d8a7b10';
    await pay({ amount: 5, classification: 'other_income', client_id: paymentClient });
    await assert.rejects(pay({ amount: 5, classification: 'other_income', client_id: paymentClient }), /duplicate key/);
  });

  describe('custom activities (ACT-01 to ACT-03)', () => {
    test('an owner adds an activity with its own group and unit, and only that business sees it', async () => {
      const [{ save_custom_activity: id }] = await as(owner, `select operations.save_custom_activity($1, null, 'Deliveries to the market', 'sales_customer', 'deliveries', 'required', 'Trips to Main Mall')`, [shop.id]);
      const types = await as(staff, 'select id, name, default_unit, group_code, is_custom, is_enabled from operations.business_activity_types($1)', [shop.id]);
      assert.deepEqual(types.find((t) => t.id === id), { id, name: 'Deliveries to the market', default_unit: 'deliveries', group_code: 'sales_customer', is_custom: true, is_enabled: true });
      assert.ok(types.filter((t) => t.id !== id).every((t) => t.is_custom === false));
      assert.deepEqual(await as(stranger, 'select id from platform.activity_types where id = $1', [id]), []);
      assert.ok(!(await as(stranger, 'select id from operations.business_activity_types($1)', [other.id])).some((t) => t.id === id));

      const [record] = await as(staff, `insert into operations.activity_records (business_id, activity_type_id, occurred_on, quantity) values ($1, $2, current_date, 3) returning unit, status`, [shop.id, id]);
      assert.deepEqual(record, { unit: 'deliveries', status: 'recorded' });
      await assert.rejects(as(stranger, `insert into operations.activity_records (business_id, activity_type_id, occurred_on, quantity) values ($1, $2, current_date, 1)`, [other.id, id]), /not available/);
    });

    test('only the owner defines activities, with a name, a unit and a valid group', async () => {
      await assert.rejects(as(staff, `select operations.save_custom_activity($1, null, 'X', 'sales_customer', 'x', 'required', null)`, [shop.id]), /permission/i);
      await assert.rejects(as(owner, `select operations.save_custom_activity($1, null, 'Y', 'nonsense', 'x', 'required', null)`, [shop.id]), /activity groups/);
      await assert.rejects(as(owner, `select operations.save_custom_activity($1, null, 'Deliveries to the market', 'sales_customer', 'x', 'required', null)`, [shop.id]), /already has/);
      const [{ save_custom_activity: id }] = await as(owner, `select operations.save_custom_activity($1, null, 'Projects', 'service_delivery', 'projects', 'optional', null)`, [shop.id]);
      await as(owner, `select operations.save_custom_activity($1, $2, 'Client projects', 'service_delivery', 'projects', 'optional', null, false)`, [shop.id, id]);
      assert.ok(!(await as(owner, 'select id from operations.business_activity_types($1)', [shop.id])).some((t) => t.id === id), 'a retired one is hidden from new records');
    });
  });
});
