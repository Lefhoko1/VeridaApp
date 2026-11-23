-- Records Module Developer Change Request v1.0.
--   * SAL-02, EXP-03: optional customers and suppliers, chosen from a list or added on the spot.
--   * SAL-03 to SAL-06, PAY-01 to PAY-11: payments kept apart from sales and expenses. Each money
--     movement is its own transaction, linked to a sale or expense or standing alone with a
--     classification. Balances come only from those transactions, and the database refuses an
--     allocation or refund that would exceed what is due, even when two arrive at once.
--   * FIN-01 to FIN-07: measures for money that actually moved, and a currency on every transaction.
--   * ACT-01 to ACT-03: activities a business defines for itself.
--   * Section 11: a client id on every record, so a retry never makes a second one.

------------------------------------------------------------------------------------------------
-- SAL-02, EXP-03: customers and suppliers.

create table records.customers (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references business.businesses (id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 120),
  phone       text check (char_length(phone) <= 40),
  notes       text check (char_length(notes) <= 500),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  created_by  uuid references identity.profiles (id),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references identity.profiles (id),
  unique (id, business_id),
  unique (business_id, name)
);

create table records.suppliers (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references business.businesses (id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 120),
  phone       text check (char_length(phone) <= 40),
  notes       text check (char_length(notes) <= 500),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  created_by  uuid references identity.profiles (id),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references identity.profiles (id),
  unique (id, business_id),
  unique (business_id, name)
);

create function records.trim_party() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.name := trim(new.name);
  new.phone := nullif(trim(new.phone), '');
  new.notes := nullif(trim(new.notes), '');
  return new;
end $$;
create trigger trim_party before insert or update on records.customers for each row execute function records.trim_party();
create trigger trim_party before insert or update on records.suppliers for each row execute function records.trim_party();

------------------------------------------------------------------------------------------------
-- Sales and expenses: a customer or supplier, the currency (FIN-07), and a client id.

alter table records.sales_transactions
  add column customer_id uuid,
  add column currency text,
  add column client_id uuid unique,
  add constraint sales_customer_fk foreign key (customer_id, business_id) references records.customers (id, business_id) on delete restrict;
alter table records.expenses
  add column supplier_id uuid,
  add column currency text,
  add column client_id uuid unique,
  add constraint expenses_supplier_fk foreign key (supplier_id, business_id) references records.suppliers (id, business_id) on delete restrict;
alter table operations.activity_records add column client_id uuid unique;

-- Existing records take their business's currency. Triggers are off so this neither changes who
-- last edited them nor fills the audit log.
alter table records.sales_transactions disable trigger user;
alter table records.expenses disable trigger user;
update records.sales_transactions s set currency = b.currency from business.businesses b where b.id = s.business_id;
update records.expenses e set currency = b.currency from business.businesses b where b.id = e.business_id;
alter table records.sales_transactions enable trigger user;
alter table records.expenses enable trigger user;
alter table records.sales_transactions alter column currency set not null, add constraint sales_currency_check check (currency ~ '^[A-Z]{3}$');
alter table records.expenses alter column currency set not null, add constraint expenses_currency_check check (currency ~ '^[A-Z]{3}$');

-- FIN-07: a record keeps the currency its business used when it was made. Clients cannot set it.
create function records.stamp_currency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select b.currency into new.currency from business.businesses b where b.id = new.business_id;
  else
    new.currency := old.currency;
  end if;
  return new;
end $$;
create trigger stamp_currency before insert or update on records.sales_transactions for each row execute function records.stamp_currency();
create trigger stamp_currency before insert or update on records.expenses for each row execute function records.stamp_currency();

------------------------------------------------------------------------------------------------
-- PAY-03: standard payment methods, and ones a business adds.

create table records.payment_methods (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references business.businesses (id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 60),
  created_at  timestamptz not null default now(),
  unique (business_id, name)
);

create function records.standard_payment_methods() returns text[]
language sql immutable set search_path = '' as $$
  select array['Cash', 'Mobile money', 'Bank transfer', 'Card', 'Cheque'];
$$;

create function records.payment_method_options(p_business_id uuid) returns setof text
language plpgsql stable set search_path = '' as $$
begin
  perform authz.require_business_permission(p_business_id, 'records.view');
  return query
    select m from unnest(records.standard_payment_methods()) with ordinality s(m, o)
    union all
    select pm.name from records.payment_methods pm where pm.business_id = p_business_id;
end $$;

------------------------------------------------------------------------------------------------
-- PAY-01 to PAY-11: payments and refunds.

create table records.payments (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references business.businesses (id) on delete cascade,
  -- payment: money for a sale or expense, or a standalone receipt or payment. refund: money
  -- returned against a sale or expense, always its own transaction (PAY-04).
  kind           text not null default 'payment' check (kind in ('payment', 'refund')),
  -- in: money received. out: money paid. Set from the link for linked transactions.
  direction      text not null check (direction in ('in', 'out')),
  sale_id        uuid,
  expense_id     uuid,
  refund_of      uuid,
  -- PAY-05, FIN-05: what a standalone transaction is, so a loan is never counted as sales.
  classification text check (classification in (
                   'loan', 'owner_contribution', 'grant', 'other_income',
                   'loan_repayment', 'owner_drawing', 'asset_purchase', 'tax', 'other_payment')),
  occurred_on    date not null,
  amount         numeric(14, 2) not null check (amount > 0),
  currency       text not null check (currency ~ '^[A-Z]{3}$'),
  method         text not null check (length(trim(method)) between 1 and 60),
  reference      text check (char_length(reference) <= 80),
  notes          text check (char_length(notes) <= 500),
  receipt_paths  text[] not null default '{}' check (business.valid_file_paths(receipt_paths, business_id, 'receipts')),
  status         text not null default 'recorded' check (status in ('recorded', 'voided')),
  void_reason    text,
  voided_at      timestamptz,
  voided_by      uuid references identity.profiles (id),
  client_id      uuid unique,
  created_at     timestamptz not null default now(),
  created_by     uuid references identity.profiles (id),
  updated_at     timestamptz not null default now(),
  updated_by     uuid references identity.profiles (id),
  unique (id, business_id),
  foreign key (sale_id, business_id) references records.sales_transactions (id, business_id) on delete cascade,
  foreign key (expense_id, business_id) references records.expenses (id, business_id) on delete cascade,
  foreign key (refund_of, business_id) references records.payments (id, business_id) on delete cascade,
  check (sale_id is null or expense_id is null),
  check (kind = 'payment' or sale_id is not null or expense_id is not null),
  check ((sale_id is null and expense_id is null) = (classification is not null) or kind = 'refund'),
  check (kind = 'payment' or classification is null),
  check (refund_of is null or kind = 'refund')
);
create index payments_sale_idx on records.payments (sale_id) where sale_id is not null;
create index payments_expense_idx on records.payments (expense_id) where expense_id is not null;
create index payments_business_date_idx on records.payments (business_id, occurred_on desc);

-- PAY-06, FIN-03, FIN-04: balances, worked out only from the original amount and the transactions
-- against it. They run as the caller, so row-level security applies.
create view records.sale_balances with (security_invoker = true) as
  select s.id as sale_id, s.business_id, s.total_amount as original_amount, s.currency,
         coalesce(sum(p.amount) filter (where p.kind = 'payment'), 0) as paid,
         coalesce(sum(p.amount) filter (where p.kind = 'refund'), 0) as refunded,
         s.total_amount - coalesce(sum(p.amount) filter (where p.kind = 'payment'), 0) as outstanding
    from records.sales_transactions s
    left join records.payments p on p.sale_id = s.id and p.status = 'recorded'
   group by s.id;

create view records.expense_balances with (security_invoker = true) as
  select e.id as expense_id, e.business_id, e.amount as original_amount, e.currency,
         coalesce(sum(p.amount) filter (where p.kind = 'payment'), 0) as paid,
         coalesce(sum(p.amount) filter (where p.kind = 'refund'), 0) as refunded,
         e.amount - coalesce(sum(p.amount) filter (where p.kind = 'payment'), 0) as outstanding
    from records.expenses e
    left join records.payments p on p.expense_id = e.id and p.status = 'recorded'
   group by e.id;

-- PAY-02, PAY-07, PAY-08: every rule on money is checked here, inside the transaction. The sale or
-- expense row is locked first, so two allocations arriving together are checked one after the
-- other and cannot together exceed the balance.
create or replace function records.validate_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  original numeric;
  parent_status text;
  parent_currency text;
  paid numeric;
  refunded numeric;
  base_amount numeric;
  base_refunded numeric;
  money text;
begin
  if tg_op = 'UPDATE' then
    -- PAY-04, section 11: a transaction is never edited, only voided.
    if (new.kind, new.direction, new.sale_id, new.expense_id, new.refund_of, new.classification, new.occurred_on,
        new.amount, new.currency, new.method, new.business_id)
       is distinct from
       (old.kind, old.direction, old.sale_id, old.expense_id, old.refund_of, old.classification, old.occurred_on,
        old.amount, old.currency, old.method, old.business_id) then
      raise exception 'A payment cannot be changed. Void it and record it again.' using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- Checked first, so someone without access learns nothing about another record's balance.
  if auth.uid() is not null and not authz.has_business_permission(new.business_id, 'records.create') then
    raise exception 'You do not have permission to record payments for this business.' using errcode = '42501';
  end if;
  new.method := trim(new.method);
  new.reference := nullif(trim(new.reference), '');
  new.notes := nullif(trim(new.notes), '');
  if not (new.method = any (records.standard_payment_methods())
          or exists (select 1 from records.payment_methods m where m.business_id = new.business_id and m.name = new.method)) then
    raise exception 'Choose a payment method from the list, or add it under payment methods first.' using errcode = '23514';
  end if;

  if new.sale_id is not null then
    select s.total_amount, s.status, s.currency into original, parent_status, parent_currency
      from records.sales_transactions s where s.id = new.sale_id and s.business_id = new.business_id for update;
    new.direction := case new.kind when 'payment' then 'in' else 'out' end;
  elsif new.expense_id is not null then
    select e.amount, e.status, e.currency into original, parent_status, parent_currency
      from records.expenses e where e.id = new.expense_id and e.business_id = new.business_id for update;
    new.direction := case new.kind when 'payment' then 'out' else 'in' end;
  else
    -- PAY-05: a standalone transaction's direction follows its classification.
    new.direction := case when new.classification in ('loan', 'owner_contribution', 'grant', 'other_income') then 'in' else 'out' end;
    select b.currency into new.currency from business.businesses b where b.id = new.business_id;
    return new;
  end if;

  if parent_status is null then
    raise exception 'This sale or expense could not be found in this business.' using errcode = 'P0002';
  end if;
  if parent_status <> 'recorded' then
    raise exception 'Payments can only be recorded against a sale or expense that is not voided.' using errcode = 'P0001';
  end if;
  -- FIN-07: never mixed with another currency.
  new.currency := parent_currency;

  select coalesce(sum(p.amount) filter (where p.kind = 'payment'), 0), coalesce(sum(p.amount) filter (where p.kind = 'refund'), 0)
    into paid, refunded
    from records.payments p
   where p.status = 'recorded' and (p.sale_id = new.sale_id or p.expense_id = new.expense_id);
  money := new.currency || ' ';

  if new.kind = 'payment' then
    if paid + new.amount > original then
      raise exception 'Only % remains to be paid on this record.', money || to_char(greatest(original - paid, 0), 'FM999999999990.00')
        using errcode = '23514';
    end if;
  else
    -- PAY-08: refunds never exceed what was actually paid.
    if refunded + new.amount > paid then
      raise exception 'Only % can still be refunded.', money || to_char(greatest(paid - refunded, 0), 'FM999999999990.00')
        using errcode = '23514';
    end if;
    if new.refund_of is not null then
      select p.amount into base_amount from records.payments p
       where p.id = new.refund_of and p.status = 'recorded' and p.kind = 'payment'
         and (p.sale_id = new.sale_id or p.expense_id = new.expense_id)
       for update;
      if base_amount is null then
        raise exception 'A refund can only be against a payment of the same record.' using errcode = '23514';
      end if;
      select coalesce(sum(p.amount), 0) into base_refunded from records.payments p
       where p.refund_of = new.refund_of and p.status = 'recorded';
      if base_refunded + new.amount > base_amount then
        raise exception 'Only % of that payment can still be refunded.', money || to_char(base_amount - base_refunded, 'FM999999999990.00')
          using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger validate_payment before insert or update on records.payments
  for each row execute function records.validate_payment();

-- PAY-04: voiding keeps the transaction, its reason and who did it. A payment that has refunds
-- against it is voided only after them.
create function records.void_payment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  select business_id into target from records.payments where id = p_id;
  if target is null then
    raise exception 'This payment could not be found.' using errcode = 'P0002';
  end if;
  perform authz.require_business_permission(target, 'records.void');
  if nullif(trim(p_reason), '') is null then
    raise exception 'Say why the payment is voided.' using errcode = '23514';
  end if;
  if exists (select 1 from records.payments r where r.refund_of = p_id and r.status = 'recorded') then
    raise exception 'Void the refunds of this payment first.' using errcode = 'P0001';
  end if;
  update records.payments
     set status = 'voided', void_reason = trim(p_reason), voided_at = now(), voided_by = auth.uid()
   where id = p_id and status = 'recorded';
  if not found then
    raise exception 'This payment has already been voided.' using errcode = 'P0001';
  end if;
end $$;

-- A sale or expense cannot drop below what was already paid on it, and one with payments cannot
-- be voided until they are, so no money is left pointing at nothing.
create function records.guard_paid_sale() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  paid numeric;
begin
  select coalesce(sum(p.amount) filter (where p.kind = 'payment'), 0) into paid
    from records.payments p where p.status = 'recorded' and p.sale_id = new.id;
  if new.status = 'voided' and old.status = 'recorded' and paid > 0 then
    raise exception 'Void or refund the payments on this sale first.' using errcode = 'P0001';
  end if;
  if round(new.quantity * new.unit_price, 2) < paid then
    raise exception 'The sale total cannot be less than the % already received.', to_char(paid, 'FM999999999990.00') using errcode = '23514';
  end if;
  return new;
end $$;

create function records.guard_paid_expense() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  paid numeric;
begin
  select coalesce(sum(p.amount) filter (where p.kind = 'payment'), 0) into paid
    from records.payments p where p.status = 'recorded' and p.expense_id = new.id;
  if new.status = 'voided' and old.status = 'recorded' and paid > 0 then
    raise exception 'Void or refund the payments on this expense first.' using errcode = 'P0001';
  end if;
  if new.amount < paid then
    raise exception 'The amount cannot be less than the % already paid.', to_char(paid, 'FM999999999990.00') using errcode = '23514';
  end if;
  return new;
end $$;

create trigger guard_paid_sale before update on records.sales_transactions for each row execute function records.guard_paid_sale();
create trigger guard_paid_expense before update on records.expenses for each row execute function records.guard_paid_expense();

------------------------------------------------------------------------------------------------
-- FIN-01 to FIN-04: measures for money that actually moved, beside sales and expenses.

alter table platform.kpi_definitions drop constraint kpi_definitions_formula_check;
alter table platform.kpi_definitions add constraint kpi_definitions_formula_check
  check (formula in ('revenue', 'expenses', 'recorded_balance', 'records_captured', 'activity_total', 'activity_latest',
                     'usable_eggs', 'hen_day_rate', 'feed_per_egg', 'expected_stock',
                     'net_sales', 'cash_received', 'cash_paid', 'receivables', 'payables'));

insert into platform.kpi_definitions (code, name, explanation, formula_text, required_data, unit_kind, formula, activity_code) values
  ('net_sales', 'Net sales', 'The value of sales in this period after refunds. It is not the money received.', 'Sales totals less refunds on those sales', 'At least one sale', 'money', 'net_sales', null),
  ('cash_received', 'Cash received from sales', 'Money actually received for sales in this period, less refunds paid out. Unpaid sales are not counted.', 'Payments received for sales less refunds', 'Payments recorded against sales', 'money', 'cash_received', null),
  ('cash_paid', 'Cash paid for expenses', 'Money actually paid for expenses in this period, less refunds from suppliers. Unpaid expenses are not counted.', 'Payments made for expenses less supplier refunds', 'Payments recorded against expenses', 'money', 'cash_paid', null),
  ('receivables', 'Owed by customers', 'What customers still owe for sales made up to the end of this period.', 'Sales totals less payments received', 'Sales and their payments', 'money', 'receivables', null),
  ('payables', 'Owed to suppliers', 'What the business still owes for expenses up to the end of this period.', 'Expense amounts less payments made', 'Expenses and their payments', 'money', 'payables', null)
on conflict (code) do nothing;

-- SAL-06: the sales measure says plainly that it is the value of sales, not cash.
update platform.kpi_definitions
   set explanation = 'The value of the sales you recorded in this period, whether or not they have been paid. Cash received is shown separately.'
 where code = 'revenue';
update platform.kpi_definitions
   set explanation = 'The costs you recorded in this period, whether or not they have been paid. Cash paid is shown separately.'
 where code = 'expenses';

create or replace function platform.add_shared_kpis() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into platform.industry_kpis (industry_code, kpi_code, sort_order, is_highlight)
  values (new.code, 'revenue', 1, true), (new.code, 'expenses', 2, true),
         (new.code, 'recorded_balance', 3, false), (new.code, 'records_captured', 4, false),
         (new.code, 'cash_received', 5, false), (new.code, 'cash_paid', 6, false),
         (new.code, 'receivables', 7, false), (new.code, 'payables', 8, false), (new.code, 'net_sales', 9, false)
  on conflict do nothing;
  return new;
end $$;

insert into platform.industry_kpis (industry_code, kpi_code, sort_order, is_highlight)
select i.code, k.code, k.ord, false
  from platform.industries i
 cross join (values ('cash_received', 5), ('cash_paid', 6), ('receivables', 7), ('payables', 8), ('net_sales', 9)) as k (code, ord)
on conflict do nothing;

create or replace function analytics.evaluate_kpi(
  p_business uuid, p_from date, p_to date, p_formula text, p_activity text,
  out value numeric, out status text, out note text
)
language plpgsql stable set search_path = '' as $$
#variable_conflict use_column
declare
  revenue    numeric;
  cost       numeric;
  has_soft   boolean;
  collected  numeric;
  rejected   numeric;
begin
  status := 'actual';

  if p_formula in ('revenue', 'recorded_balance') then
    select sum(total_amount) into revenue from records.sales_transactions
     where business_id = p_business and status = 'recorded' and occurred_on between p_from and p_to;
  end if;
  if p_formula in ('expenses', 'recorded_balance') then
    select sum(amount), coalesce(bool_or(certainty <> 'recorded'), false) into cost, has_soft
      from records.expenses
     where business_id = p_business and status = 'recorded' and occurred_on between p_from and p_to;
  end if;

  case p_formula
    when 'revenue' then
      value := revenue;
      if revenue is null then
        status := 'unavailable';
        note := 'No sales recorded in this period.';
      end if;
    when 'expenses' then
      value := cost;
      if cost is null then
        status := 'unavailable';
        note := 'No expenses recorded in this period.';
      elsif has_soft then
        status := 'estimated';
        note := 'Includes estimated or incomplete costs.';
      end if;
    when 'recorded_balance' then
      if revenue is null or cost is null then
        status := 'unavailable';
        note := 'Record at least one sale and one expense in this period.';
      else
        value := revenue - cost;
        status := 'estimated';
        note := 'Simple recorded balance, not verified net profit.';
      end if;
    -- Records change request FIN-01 to FIN-04, PAY-09: money that actually moved, from payments,
    -- reported apart from the value of sales and expenses. Refunds reduce what they refund.
    when 'net_sales' then
      select sum(s.total_amount) - coalesce(sum(b.refunded), 0) into value
        from records.sales_transactions s
        join records.sale_balances b on b.sale_id = s.id
       where s.business_id = p_business and s.status = 'recorded' and s.occurred_on between p_from and p_to;
      if value is null then
        status := 'unavailable';
        note := 'No sales recorded in this period.';
      end if;
    when 'cash_received' then
      select sum(case p.kind when 'payment' then p.amount else -p.amount end) into value
        from records.payments p
       where p.business_id = p_business and p.status = 'recorded' and p.sale_id is not null
         and p.occurred_on between p_from and p_to;
      if value is null then
        status := 'unavailable';
        note := 'No payments for sales recorded in this period.';
      end if;
    when 'cash_paid' then
      select sum(case p.kind when 'payment' then p.amount else -p.amount end) into value
        from records.payments p
       where p.business_id = p_business and p.status = 'recorded' and p.expense_id is not null
         and p.occurred_on between p_from and p_to;
      if value is null then
        status := 'unavailable';
        note := 'No payments for expenses recorded in this period.';
      end if;
    when 'receivables' then
      select sum(b.outstanding) into value
        from records.sale_balances b
        join records.sales_transactions s on s.id = b.sale_id
       where s.business_id = p_business and s.status = 'recorded' and s.occurred_on <= p_to;
      value := coalesce(value, 0);
      note := 'Sales up to the end of the period not yet paid for.';
    when 'payables' then
      select sum(b.outstanding) into value
        from records.expense_balances b
        join records.expenses e on e.id = b.expense_id
       where e.business_id = p_business and e.status = 'recorded' and e.occurred_on <= p_to;
      value := coalesce(value, 0);
      note := 'Expenses up to the end of the period not yet paid.';
    when 'records_captured' then
      select (select count(*) from records.sales_transactions
               where business_id = p_business and status = 'recorded' and occurred_on between p_from and p_to)
           + (select count(*) from records.expenses
               where business_id = p_business and status = 'recorded' and occurred_on between p_from and p_to)
           + (select count(*) from operations.activity_records
               where business_id = p_business and status = 'recorded' and occurred_on between p_from and p_to)
        into value;
    when 'activity_total' then
      value := analytics.activity_total(p_business, p_from, p_to, p_activity);
      if value is null then
        status := 'unavailable';
        note := 'Nothing recorded for this in the period.';
      end if;
    when 'activity_latest' then
      select r.quantity into value
        from operations.activity_records r
        join platform.activity_types t on t.id = r.activity_type_id
       where r.business_id = p_business and r.status = 'recorded' and t.code = p_activity
         and r.occurred_on between p_from and p_to
       order by r.occurred_on desc, r.created_at desc
       limit 1;
      if value is null then
        status := 'unavailable';
        note := 'Nothing recorded for this in the period.';
      end if;
    when 'usable_eggs' then
      collected := analytics.activity_total(p_business, p_from, p_to, 'eggs_collected');
      rejected := coalesce(analytics.activity_total(p_business, p_from, p_to, 'eggs_rejected'), 0);
      if collected is null then
        status := 'unavailable';
        note := 'Record eggs collected to calculate usable eggs.';
      else
        value := collected - rejected;
      end if;
    when 'hen_day_rate' then
      select r.value, r.status, r.note into value, status, note
        from analytics.hen_day_rate(p_business, p_from, p_to) r;
    when 'feed_per_egg' then
      select r.value, r.status, r.note into value, status, note
        from analytics.feed_per_egg(p_business, p_from, p_to) r;
    when 'expected_stock' then
      select r.value, r.status, r.note into value, status, note
        from analytics.expected_stock(p_business, p_from, p_to) r;
    else
      status := 'unavailable';
      note := 'This KPI is not supported.';
  end case;
end $$;

------------------------------------------------------------------------------------------------
-- ACT-01 to ACT-03: activities a business defines for itself, with its own group and units. They
-- are kept with the standard types, so forms, links and the lifecycle treat them the same, but
-- only their business sees or uses them.

alter table platform.activity_types add column business_id uuid references business.businesses (id) on delete cascade;
create index activity_types_business_idx on platform.activity_types (business_id) where business_id is not null;

drop policy activity_types_read on platform.activity_types;
create policy activity_types_read on platform.activity_types for select to authenticated
  using (business_id is null
         or authz.has_business_permission(business_id, 'records.view')
         or (select authz.has_platform_permission('configuration.manage')));

create or replace function operations.validate_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  config platform.activity_types;
  completed boolean := new.status = 'recorded';
begin
  select t.* into config
    from platform.activity_types t
    join business.businesses b on t.industry_code = any (business.all_industries(b.industry_code, b.additional_industries))
   where t.id = new.activity_type_id and b.id = new.business_id
     and (t.business_id is null or t.business_id = new.business_id);
  if not found then
    raise exception 'This activity is not available for this type of business.' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('planned', 'in_progress', 'recorded', 'requires_review') then
      raise exception 'A new activity must be planned, in progress, completed or waiting for review.' using errcode = '23514';
    end if;
  end if;

  -- Voiding or cancelling an older record must not fail on a rule added later, and those
  -- changes leave the rest of the record alone.
  if tg_op = 'UPDATE' and new.status in ('voided', 'cancelled') then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and (new.activity_type_id, new.quantity, new.unit, new.notes, new.details, new.status,
          new.responsible_user_id, new.sale_id, new.expense_id, new.product_id)
         is not distinct from
         (old.activity_type_id, old.quantity, old.unit, old.notes, old.details, old.status,
          old.responsible_user_id, old.sale_id, old.expense_id, old.product_id) then
    return new;
  end if;

  -- A type switched off or retired stays usable on the records that already have it.
  if (tg_op = 'INSERT' or new.activity_type_id is distinct from old.activity_type_id)
     and not operations.activity_type_enabled(new.business_id, new.activity_type_id) then
    raise exception '% is switched off for this business.', config.name using errcode = '23514';
  end if;

  if config.quantity_mode = 'none' then
    new.quantity := null;
    new.unit := null;
  elsif new.quantity is null then
    if config.quantity_mode = 'required' and completed then
      raise exception '% needs a quantity.', config.name using errcode = '23514';
    end if;
    new.unit := null;
  else
    if coalesce(trim(new.unit), '') = '' then
      new.unit := config.default_unit;
    end if;
    if new.quantity < 0 and not config.allows_negative then
      raise exception '% cannot be negative.', config.name using errcode = '23514';
    end if;
    if config.min_quantity is not null and new.quantity < config.min_quantity then
      raise exception '% cannot be less than %.', config.name, config.min_quantity using errcode = '23514';
    end if;
    if config.max_quantity is not null and new.quantity > config.max_quantity then
      raise exception '% cannot be more than %.', config.name, config.max_quantity using errcode = '23514';
    end if;
    if config.whole_numbers_only and new.quantity <> trunc(new.quantity) then
      raise exception '% must be a whole number.', config.name using errcode = '23514';
    end if;
    if cardinality(config.allowed_units) > 0
       and not exists (select 1 from unnest(config.allowed_units) u where lower(u) = lower(trim(new.unit))) then
      raise exception '% must use one of these units: %.', config.name, array_to_string(config.allowed_units, ', ')
        using errcode = '23514';
    end if;
  end if;

  if config.notes_required and completed and coalesce(trim(new.notes), '') = '' then
    raise exception '% needs a note.', config.name using errcode = '23514';
  end if;

  perform operations.check_activity_details(new.activity_type_id, new.details, completed);
  if tg_op = 'INSERT' or new.details is distinct from old.details or new.activity_type_id is distinct from old.activity_type_id then
    new.form_version := config.form_version;
  end if;

  if new.responsible_user_id is not null
     and (tg_op = 'INSERT' or new.responsible_user_id is distinct from old.responsible_user_id)
     and not exists (select 1 from business.memberships m
                      where m.business_id = new.business_id and m.user_id = new.responsible_user_id and m.status = 'active') then
    raise exception 'The responsible person must be a member of this business.' using errcode = '23514';
  end if;
  return new;
end $$;

drop function operations.business_activity_types(uuid);
create function operations.business_activity_types(p_business_id uuid)
returns table (
  id uuid, industry_code text, code text, name text, description text, group_code text, group_name text,
  default_unit text, quantity_mode text, uses_flock boolean, allows_negative boolean, min_quantity numeric,
  max_quantity numeric, whole_numbers_only boolean, notes_required boolean, allowed_units text[],
  is_enabled boolean, enabled_by_default boolean, form_version int, fields jsonb, is_custom boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform authz.require_business_permission(p_business_id, 'records.view');
  return query
    select t.id, t.industry_code, t.code, t.name, t.description, t.group_code, g.name,
           t.default_unit, t.quantity_mode, t.uses_flock, t.allows_negative, t.min_quantity,
           t.max_quantity, t.whole_numbers_only, t.notes_required, t.allowed_units,
           coalesce(s.is_enabled, t.enabled_by_default), t.enabled_by_default, t.form_version,
           coalesce((select jsonb_agg(jsonb_build_object(
                       'code', f.code, 'label', f.label, 'help', f.help, 'data_type', f.data_type,
                       'is_required', f.is_required, 'unit', f.unit, 'options', to_jsonb(f.options),
                       'min_value', f.min_value, 'max_value', f.max_value) order by f.sort_order, f.label)
                       from platform.activity_type_fields f
                      where f.activity_type_id = t.id and f.is_active), '[]'::jsonb),
           t.business_id is not null
      from business.businesses b
     cross join lateral unnest(business.all_industries(b.industry_code, b.additional_industries))
           with ordinality as bt (industry_code, type_order)
      join platform.activity_types t on t.industry_code = bt.industry_code
      join platform.activity_groups g on g.code = t.group_code
      left join operations.activity_type_settings s on s.business_id = b.id and s.activity_type_id = t.id
     where b.id = p_business_id and t.is_active and g.is_active
       and (t.business_id is null or t.business_id = b.id)
     order by bt.type_order, t.sort_order, t.name;
end $$;
grant execute on function operations.business_activity_types(uuid) to authenticated;

create function operations.save_custom_activity(
  p_business_id uuid, p_id uuid, p_name text, p_group_code text, p_unit text, p_quantity_mode text,
  p_description text, p_is_active boolean default true
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  saved uuid;
  main_type text;
begin
  -- ACT-01: the business owner decides what the business records.
  perform authz.require_business_permission(p_business_id, 'business.manage');
  if length(trim(coalesce(p_name, ''))) not between 1 and 80 then
    raise exception 'Give the activity a name of up to 80 characters.' using errcode = '23514';
  end if;
  if length(trim(coalesce(p_unit, ''))) not between 1 and 30 then
    raise exception 'Say what it is counted in, such as eggs, kg, deliveries or hours.' using errcode = '23514';
  end if;
  if p_quantity_mode not in ('required', 'optional', 'none') then
    raise exception 'Choose whether it records a quantity.' using errcode = '23514';
  end if;
  if not exists (select 1 from platform.activity_groups g where g.code = p_group_code and g.is_active) then
    raise exception 'Choose one of the activity groups.' using errcode = '23514';
  end if;
  if exists (select 1 from platform.activity_types t
              where lower(t.name) = lower(trim(p_name)) and (t.business_id = p_business_id)
                and (p_id is null or t.id <> p_id)) then
    raise exception 'This business already has an activity with that name.' using errcode = '23505';
  end if;
  select b.industry_code into main_type from business.businesses b where b.id = p_business_id;

  if p_id is null then
    insert into platform.activity_types (industry_code, code, name, description, default_unit, group_code, quantity_mode,
                                         enabled_by_default, business_id, sort_order)
    values (main_type, 'custom_' || left(replace(gen_random_uuid()::text, '-', ''), 12), trim(p_name),
            coalesce(nullif(trim(p_description), ''), ''), trim(p_unit), p_group_code, p_quantity_mode, true, p_business_id, 1000)
    returning id into saved;
  else
    update platform.activity_types
       set name = trim(p_name), description = coalesce(nullif(trim(p_description), ''), ''), default_unit = trim(p_unit),
           group_code = p_group_code, quantity_mode = p_quantity_mode, is_active = coalesce(p_is_active, true)
     where id = p_id and business_id = p_business_id
    returning id into saved;
    if saved is null then
      raise exception 'This activity could not be found.' using errcode = 'P0002';
    end if;
  end if;
  return saved;
end $$;
grant execute on function operations.save_custom_activity(uuid, uuid, text, text, text, text, text, boolean) to authenticated;

------------------------------------------------------------------------------------------------
-- Access (section 11). Payments are written only by inserting new ones and voiding.

select audit.enable_tracking('records.customers');
select audit.enable_tracking('records.suppliers');
select audit.enable_tracking('records.payments');
create trigger capture_change after insert or update or delete on records.payment_methods
  for each row execute function audit.capture_change();

alter table records.customers enable row level security;
alter table records.suppliers enable row level security;
alter table records.payment_methods enable row level security;
alter table records.payments enable row level security;

create policy customers_read on records.customers for select to authenticated
  using (authz.has_business_permission(business_id, 'records.view'));
create policy customers_insert on records.customers for insert to authenticated
  with check (authz.has_business_permission(business_id, 'records.create'));
create policy customers_update on records.customers for update to authenticated
  using (authz.has_business_permission(business_id, 'records.edit'))
  with check (authz.has_business_permission(business_id, 'records.edit'));
create policy suppliers_read on records.suppliers for select to authenticated
  using (authz.has_business_permission(business_id, 'records.view'));
create policy suppliers_insert on records.suppliers for insert to authenticated
  with check (authz.has_business_permission(business_id, 'records.create'));
create policy suppliers_update on records.suppliers for update to authenticated
  using (authz.has_business_permission(business_id, 'records.edit'))
  with check (authz.has_business_permission(business_id, 'records.edit'));

create policy payment_methods_read on records.payment_methods for select to authenticated
  using (authz.has_business_permission(business_id, 'records.view'));
create policy payment_methods_insert on records.payment_methods for insert to authenticated
  with check (authz.has_business_permission(business_id, 'business.manage'));
create policy payment_methods_delete on records.payment_methods for delete to authenticated
  using (authz.has_business_permission(business_id, 'business.manage'));

create policy payments_read on records.payments for select to authenticated
  using (authz.has_business_permission(business_id, 'records.view'));
create policy payments_insert on records.payments for insert to authenticated
  with check (authz.has_business_permission(business_id, 'records.create'));

grant select on records.customers, records.suppliers, records.payment_methods, records.payments,
                records.sale_balances, records.expense_balances to authenticated;
grant insert (business_id, name, phone, notes), update (name, phone, notes, is_active) on records.customers, records.suppliers to authenticated;
grant insert (business_id, name), delete on records.payment_methods to authenticated;
grant insert (business_id, kind, sale_id, expense_id, refund_of, classification, occurred_on, amount, method, reference, notes,
              receipt_paths, client_id) on records.payments to authenticated;
grant insert (customer_id, client_id), update (customer_id) on records.sales_transactions to authenticated;
grant insert (supplier_id, client_id), update (supplier_id) on records.expenses to authenticated;
grant insert (client_id) on operations.activity_records to authenticated;
grant execute on function records.standard_payment_methods() to authenticated;
grant execute on function records.payment_method_options(uuid) to authenticated;
grant execute on function records.void_payment(uuid, text) to authenticated;
