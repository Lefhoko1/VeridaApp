// Records, Products & Inventory and Customers & Suppliers: stock kept from sales and purchases,
// adjustments and counts, and what each customer and supplier adds up to.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

import { addMember, asUser, createDatabase, createUser, registerBusiness } from './harness.mjs';

describe('records inventory and contacts', () => {
  let db, owner, staff, viewer, stranger, shop;
  const day = '2026-12-01';

  const as = async (user, sql, params = []) => (await asUser(db, user.id, (tx) => tx.query(sql, params))).rows;
  const one = async (user, sql, params = []) => (await as(user, sql, params))[0];
  const product = (name, track = true, user = owner) =>
    one(user, `insert into records.products (business_id, name, unit, selling_price, track_stock, reorder_level) values ($1, $2, 'tray', 45, $3, 5) returning *`, [shop.id, name, track]);
  const stock = async (id) => Number((await one(viewer, 'select stock_on_hand from records.products where id = $1', [id])).stock_on_hand);
  const sell = (productId, quantity, user = staff, extra = {}) =>
    one(user, `insert into records.sales_transactions (business_id, occurred_on, product_id, item_name, category, quantity, unit_price, customer_id)
               values ($1, $2, $3, 'Eggs', 'Egg sales', $4, 45, $5) returning *`, [shop.id, day, productId, quantity, extra.customerId ?? null]);
  const buy = (productId, quantity, user = staff, extra = {}) =>
    one(user, `insert into records.expenses (business_id, occurred_on, category, description, amount, quantity, unit, product_id, supplier_id)
               values ($1, $2, 'Stock', 'Trays bought', 300, $3, 'tray', $4, $5) returning *`, [shop.id, day, quantity, productId, extra.supplierId ?? null]);
  const adjust = (user, productId, mode, quantity, reason = null) => one(user, 'select records.adjust_stock($1, $2, $3, $4) as level', [productId, mode, quantity, reason]);

  before(async () => {
    db = await createDatabase();
    owner = await createUser(db, { name: 'Stock Owner' });
    staff = await createUser(db, { name: 'Stock Staff' });
    viewer = await createUser(db, { name: 'Stock Viewer' });
    stranger = await createUser(db, { name: 'Stock Stranger' });
    shop = await registerBusiness(db, owner.id, { name: 'Stock Farm', industry: 'poultry' });
    await registerBusiness(db, stranger.id, { name: 'Other Stock Farm', industry: 'poultry' });
    await addMember(db, owner.id, staff, shop.id, 'staff');
    await addMember(db, owner.id, viewer, shop.id, 'viewer');
  });

  test('a sale takes stock out and a purchase puts it in, each leaving a movement', async () => {
    const eggs = await product('Eggs, tray of 30');
    await adjust(staff, eggs.id, 'count', 40);
    await sell(eggs.id, 12);
    await buy(eggs.id, 20);
    assert.equal(await stock(eggs.id), 48);
    const moves = await as(viewer, 'select kind, quantity_change::float as change, quantity_after::float as after from records.stock_movements where product_id = $1 order by created_at, quantity_after', [eggs.id]);
    assert.deepEqual(moves.map((m) => m.kind), ['count', 'sale', 'purchase']);
    assert.deepEqual(moves.map((m) => m.after), [40, 28, 48]);
  });

  test('voiding or correcting a sale puts its stock back', async () => {
    const hens = await product('Spent hens');
    await adjust(owner, hens.id, 'count', 10);
    const s = await sell(hens.id, 4);
    await as(staff, 'update records.sales_transactions set quantity = 3 where id = $1', [s.id]);
    assert.equal(await stock(hens.id), 7, 'the edit took out the difference only');
    await as(owner, 'select records.void_sale($1, $2)', [s.id, 'Entered twice']);
    assert.equal(await stock(hens.id), 10, 'the void put everything back');
  });

  test('a product that is not stocked is left alone', async () => {
    const service = await product('Delivery', false);
    await sell(service.id, 2);
    assert.equal(await stock(service.id), 0);
    await assert.rejects(adjust(owner, service.id, 'added', 5, 'Found'), /Turn on stock keeping/);
  });

  test('adding or removing by hand needs a reason; a count does not', async () => {
    const feed = await product('Layer mash');
    await assert.rejects(adjust(staff, feed.id, 'removed', 2), /Say why/);
    assert.equal(Number((await adjust(staff, feed.id, 'added', 5, 'Opening stock')).level), 5);
    assert.equal(Number((await adjust(staff, feed.id, 'removed', 2, 'Damaged')).level), 3);
    assert.equal(Number((await adjust(staff, feed.id, 'count', 3)).level), 3);
    const kinds = await as(viewer, 'select kind from records.stock_movements where product_id = $1', [feed.id]);
    assert.equal(kinds.length, 3, 'a count that matches is still kept');
  });

  test('stock is written only through the functions, and only by people who can record', async () => {
    const trays = await product('Empty trays');
    await as(owner, 'update records.products set stock_on_hand = 999 where id = $1', [trays.id]).catch(() => null);
    assert.equal(await stock(trays.id), 0, 'no one sets the level directly');
    await assert.rejects(as(owner, `insert into records.stock_movements (business_id, product_id, occurred_on, kind, quantity_change, quantity_after) values ($1, $2, $3, 'added', 5, 5)`, [shop.id, trays.id, day]), /permission denied/);
    await assert.rejects(adjust(viewer, trays.id, 'added', 5, 'Gift'), /permission|not allowed|denied/i);
    await assert.rejects(adjust(stranger, trays.id, 'added', 5, 'Gift'), /permission|not allowed|denied/i);
    assert.equal((await as(stranger, 'select id from records.stock_movements where product_id = $1', [trays.id])).length, 0);
  });

  test('each customer and supplier adds up what was sold, bought and is still owed', async () => {
    const eggs = await product('Eggs for summaries', false);
    const customer = await one(staff, `insert into records.customers (business_id, name, email, location) values ($1, 'Mma Kgosi', 'kgosi@example.com', 'Gaborone') returning *`, [shop.id]);
    await sell(eggs.id, 10, staff, { customerId: customer.id });
    const paid = await sell(eggs.id, 2, staff, { customerId: customer.id });
    await as(owner, `insert into records.payments (business_id, occurred_on, sale_id, amount, method, kind) values ($1, $2, $3, 90, 'Cash', 'payment')`, [shop.id, day, paid.id]);
    const c = await one(viewer, 'select sales_count, total_sales::float as total, outstanding::float as owed, last_sale_on::text as last from records.customer_summaries($1) where customer_id = $2', [shop.id, customer.id]);
    assert.deepEqual(c, { sales_count: 2, total: 540, owed: 450, last: day });

    const supplier = await one(staff, `insert into records.suppliers (business_id, name) values ($1, 'Feed Co') returning *`, [shop.id]);
    await buy(null, null, staff, { supplierId: supplier.id });
    const s = await one(viewer, 'select purchases_count, total_spent::float as total, outstanding::float as owed from records.supplier_summaries($1) where supplier_id = $2', [shop.id, supplier.id]);
    assert.deepEqual(s, { purchases_count: 1, total: 300, owed: 300 });
    assert.equal((await as(stranger, 'select * from records.customer_summaries($1)', [shop.id])).length, 0);
  });
});
