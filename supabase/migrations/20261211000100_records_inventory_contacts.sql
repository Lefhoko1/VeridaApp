-- Records, Products & Inventory and Customers & Suppliers.
--
-- Stock is kept automatically: a recorded sale of a stocked product takes it out, an expense that
-- buys a stocked product puts it in, and voiding or correcting either puts things back. People add
-- or remove stock by hand, or count it, through records.adjust_stock. Every change is a row in
-- records.stock_movements, so the level on hand can always be explained. Nothing else writes stock.

------------------------------------------------------------------------------------------------
-- Products that are stocked.

alter table records.products
  add column track_stock   boolean not null default false,
  add column stock_on_hand numeric(14, 3) not null default 0,
  add column reorder_level numeric(14, 3) check (reorder_level is null or reorder_level >= 0),
  add column cost_price    numeric(14, 2) check (cost_price is null or cost_price >= 0);

grant insert (track_stock, reorder_level, cost_price), update (track_stock, reorder_level, cost_price)
  on records.products to authenticated;

-- An expense can be a purchase of stock for one product.
alter table records.expenses add column product_id uuid;
alter table records.expenses
  add constraint expenses_product_fk foreign key (product_id, business_id) references records.products (id, business_id) on delete restrict;
grant insert (product_id), update (product_id) on records.expenses to authenticated;

create table records.stock_movements (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references business.businesses (id) on delete cascade,
  product_id      uuid not null,
  occurred_on     date not null,
  kind            text not null check (kind in ('sale', 'purchase', 'added', 'removed', 'count', 'correction')),
  quantity_change numeric(14, 3) not null,
  quantity_after  numeric(14, 3) not null,
  sale_id         uuid references records.sales_transactions (id) on delete cascade,
  expense_id      uuid references records.expenses (id) on delete cascade,
  reason          text check (char_length(reason) <= 300),
  created_at      timestamptz not null default now(),
  created_by      uuid references identity.profiles (id) default auth.uid(),
  foreign key (product_id, business_id) references records.products (id, business_id) on delete cascade
);
create index stock_movements_product_idx on records.stock_movements (product_id, created_at desc);

alter table records.stock_movements enable row level security;
create policy stock_movements_read on records.stock_movements for select to authenticated
  using (authz.has_business_permission(business_id, 'records.view'));
-- Read only: movements are written by the functions below, never by a client.
grant select on records.stock_movements to authenticated;

-- The one place stock changes. Does nothing for a product that is not stocked.
create function records.move_stock(p_product_id uuid, p_change numeric, p_kind text, p_on date,
                                   p_sale_id uuid, p_expense_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  product records.products;
begin
  if p_product_id is null or p_change = 0 then
    return;
  end if;
  select * into product from records.products where id = p_product_id for update;
  if not found or not product.track_stock then
    return;
  end if;
  update records.products set stock_on_hand = stock_on_hand + p_change where id = p_product_id;
  insert into records.stock_movements (business_id, product_id, occurred_on, kind, quantity_change, quantity_after,
                                       sale_id, expense_id, reason)
  values (product.business_id, p_product_id, coalesce(p_on, current_date), p_kind, p_change,
          product.stock_on_hand + p_change, p_sale_id, p_expense_id, p_reason);
end $$;

-- A sale takes its quantity out while it is recorded. An edit or a void puts back what the old
-- version took and takes out what the new one takes.
create function records.stock_from_sale() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status = 'recorded' then
    if new.status = 'voided' then
      perform records.move_stock(old.product_id, old.quantity, 'correction', new.occurred_on, new.id, null, 'Sale voided');
      return new;
    end if;
    if old.product_id is not distinct from new.product_id and old.quantity = new.quantity then
      return new;
    end if;
    perform records.move_stock(old.product_id, old.quantity, 'correction', new.occurred_on, new.id, null, 'Sale changed');
  end if;
  if new.status = 'recorded' then
    perform records.move_stock(new.product_id, -new.quantity, 'sale', new.occurred_on, new.id, null, null);
  end if;
  return new;
end $$;

create trigger stock_from_sale after insert or update of product_id, quantity, status on records.sales_transactions
  for each row execute function records.stock_from_sale();

-- An expense for a stocked product brings its quantity in, in the same way.
create function records.stock_from_expense() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status = 'recorded' and old.product_id is not null and coalesce(old.quantity, 0) > 0 then
    if new.status = 'voided' then
      perform records.move_stock(old.product_id, -old.quantity, 'correction', new.occurred_on, null, new.id, 'Purchase voided');
      return new;
    end if;
    if old.product_id is not distinct from new.product_id and old.quantity is not distinct from new.quantity then
      return new;
    end if;
    perform records.move_stock(old.product_id, -old.quantity, 'correction', new.occurred_on, null, new.id, 'Purchase changed');
  end if;
  if new.status = 'recorded' and new.product_id is not null and coalesce(new.quantity, 0) > 0 then
    perform records.move_stock(new.product_id, new.quantity, 'purchase', new.occurred_on, null, new.id, null);
  end if;
  return new;
end $$;

create trigger stock_from_expense after insert or update of product_id, quantity, status on records.expenses
  for each row execute function records.stock_from_expense();

-- Stock added or removed by hand (with a reason), or counted. A count sets the level and records
-- the difference. Anyone who can record may do it.
create function records.adjust_stock(p_product_id uuid, p_mode text, p_quantity numeric, p_reason text, p_on date default null)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  product records.products;
  change numeric;
  reason text := nullif(trim(p_reason), '');
begin
  select * into product from records.products where id = p_product_id;
  if not found then
    raise exception 'This product could not be found.' using errcode = 'P0002';
  end if;
  perform authz.require_business_permission(product.business_id, 'records.create');
  if not product.track_stock then
    raise exception 'Turn on stock keeping for this product first.' using errcode = 'P0001';
  end if;
  if p_quantity is null or p_quantity < 0 then
    raise exception 'Enter a quantity of zero or more.' using errcode = '23514';
  end if;
  if p_mode = 'count' then
    change := p_quantity - product.stock_on_hand;
    if change = 0 then
      -- A count that matches is still worth keeping: it confirms the level on that day.
      insert into records.stock_movements (business_id, product_id, occurred_on, kind, quantity_change, quantity_after, reason)
      values (product.business_id, product.id, coalesce(p_on, current_date), 'count', 0, product.stock_on_hand, reason);
      return product.stock_on_hand;
    end if;
    perform records.move_stock(product.id, change, 'count', p_on, null, null, reason);
  elsif p_mode in ('added', 'removed') then
    if p_quantity = 0 then
      raise exception 'Enter how many.' using errcode = '23514';
    end if;
    if reason is null then
      raise exception 'Say why the stock changed, such as damaged or used on the farm.' using errcode = '23514';
    end if;
    perform records.move_stock(product.id, case p_mode when 'added' then p_quantity else -p_quantity end, p_mode, p_on, null, null, reason);
  else
    raise exception 'Unknown stock change.' using errcode = '22023';
  end if;
  return (select stock_on_hand from records.products where id = p_product_id);
end $$;
grant execute on function records.adjust_stock(uuid, text, numeric, text, date) to authenticated;

------------------------------------------------------------------------------------------------
-- Customers and suppliers: more ways to reach them, and what the business has done with each.

alter table records.customers
  add column email    text check (char_length(email) <= 160),
  add column location text check (char_length(location) <= 160);
alter table records.suppliers
  add column email    text check (char_length(email) <= 160),
  add column location text check (char_length(location) <= 160);
grant insert (email, location), update (email, location) on records.customers, records.suppliers to authenticated;

-- Per customer: recorded sales, their value, what is still owed and the latest sale. Runs as the
-- caller, so row-level security decides what is counted.
create function records.customer_summaries(p_business_id uuid)
returns table (customer_id uuid, sales_count int, total_sales numeric, outstanding numeric, last_sale_on date)
language sql stable set search_path = '' as $$
  select c.id,
         count(s.id)::int,
         coalesce(sum(s.total_amount), 0),
         coalesce(sum(greatest(b.outstanding, 0)), 0),
         max(s.occurred_on)
    from records.customers c
    left join records.sales_transactions s on s.customer_id = c.id and s.status = 'recorded'
    left join records.sale_balances b on b.sale_id = s.id
   where c.business_id = p_business_id
   group by c.id;
$$;
grant execute on function records.customer_summaries(uuid) to authenticated;

create function records.supplier_summaries(p_business_id uuid)
returns table (supplier_id uuid, purchases_count int, total_spent numeric, outstanding numeric, last_purchase_on date)
language sql stable set search_path = '' as $$
  select sp.id,
         count(e.id)::int,
         coalesce(sum(e.amount), 0),
         coalesce(sum(greatest(b.outstanding, 0)), 0),
         max(e.occurred_on)
    from records.suppliers sp
    left join records.expenses e on e.supplier_id = sp.id and e.status = 'recorded'
    left join records.expense_balances b on b.expense_id = e.id
   where sp.business_id = p_business_id
   group by sp.id;
$$;
grant execute on function records.supplier_summaries(uuid) to authenticated;
