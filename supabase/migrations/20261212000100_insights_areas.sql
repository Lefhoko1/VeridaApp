-- Insights in four areas: Financial Performance, Sales & Customer, Operations & Resource, and
-- Business Performance & Health.
--
-- Every function here runs as the caller (no security definer), so row-level security still
-- decides what is counted, and each first checks that the caller may see analytics. Figures a
-- person may not see, such as staff pay or the plan, come back as null rather than as zero.

------------------------------------------------------------------------------------------------
-- What made up a total: the biggest products, customers, categories, suppliers or activities in a
-- period, largest first. For activities the total is the quantity recorded.

create function analytics.breakdown(p_business_id uuid, p_from date, p_to date, p_dimension text, p_limit int default 8)
returns table (label text, total numeric, entries int)
language plpgsql stable set search_path = '' as $$
begin
  perform authz.require_business_permission(p_business_id, 'analytics.view');
  if p_from > p_to then
    raise exception 'The reporting period start must be before its end.' using errcode = '22023';
  end if;

  if p_dimension = 'product' then
    return query
      select coalesce(p.name, s.item_name), sum(s.total_amount)::numeric, count(*)::int
        from records.sales_transactions s
        left join records.products p on p.id = s.product_id
       where s.business_id = p_business_id and s.status = 'recorded' and s.occurred_on between p_from and p_to
       group by 1 order by 2 desc, 1 limit p_limit;
  elsif p_dimension = 'sale_category' then
    return query
      select s.category, sum(s.total_amount)::numeric, count(*)::int
        from records.sales_transactions s
       where s.business_id = p_business_id and s.status = 'recorded' and s.occurred_on between p_from and p_to
       group by 1 order by 2 desc, 1 limit p_limit;
  elsif p_dimension = 'customer' then
    return query
      select c.name, sum(s.total_amount)::numeric, count(*)::int
        from records.sales_transactions s
        join records.customers c on c.id = s.customer_id
       where s.business_id = p_business_id and s.status = 'recorded' and s.occurred_on between p_from and p_to
       group by 1 order by 2 desc, 1 limit p_limit;
  elsif p_dimension = 'expense_category' then
    return query
      select e.category, sum(e.amount)::numeric, count(*)::int
        from records.expenses e
       where e.business_id = p_business_id and e.status = 'recorded' and e.occurred_on between p_from and p_to
       group by 1 order by 2 desc, 1 limit p_limit;
  elsif p_dimension = 'supplier' then
    return query
      select sp.name, sum(e.amount)::numeric, count(*)::int
        from records.expenses e
        join records.suppliers sp on sp.id = e.supplier_id
       where e.business_id = p_business_id and e.status = 'recorded' and e.occurred_on between p_from and p_to
       group by 1 order by 2 desc, 1 limit p_limit;
  elsif p_dimension = 'activity' then
    return query
      select t.name, sum(a.quantity)::numeric, count(*)::int
        from operations.activity_records a
        join platform.activity_types t on t.id = a.activity_type_id
       where a.business_id = p_business_id and a.status = 'recorded' and a.occurred_on between p_from and p_to
       group by 1 order by 3 desc, 1 limit p_limit;
  else
    raise exception 'Unknown breakdown: %', p_dimension using errcode = '22023';
  end if;
end $$;
grant execute on function analytics.breakdown(uuid, date, date, text, int) to authenticated;

------------------------------------------------------------------------------------------------
-- Sales & Customer: how many sales, their average, and how many customers bought, came back or
-- were new in the period. A sale with no customer named counts only towards the sales.

create function analytics.sales_summary(p_business_id uuid, p_from date, p_to date)
returns table (sales_count int, average_sale numeric, customers_buying int, repeat_customers int,
               new_customers int, sales_without_customer int)
language plpgsql stable set search_path = '' as $$
begin
  perform authz.require_business_permission(p_business_id, 'analytics.view');
  if p_from > p_to then
    raise exception 'The reporting period start must be before its end.' using errcode = '22023';
  end if;

  return query
    with period as (
      select s.customer_id, s.total_amount
        from records.sales_transactions s
       where s.business_id = p_business_id and s.status = 'recorded' and s.occurred_on between p_from and p_to
    ), per_customer as (
      select customer_id, count(*) as sales from period where customer_id is not null group by customer_id
    ), first_sales as (
      select s.customer_id, min(s.occurred_on) as first_on
        from records.sales_transactions s
       where s.business_id = p_business_id and s.status = 'recorded' and s.customer_id is not null
       group by s.customer_id
    )
    select (select count(*) from period)::int,
           (select round(avg(total_amount), 2) from period)::numeric,
           (select count(*) from per_customer)::int,
           (select count(*) from per_customer where sales >= 2)::int,
           (select count(*) from first_sales f where f.first_on between p_from and p_to)::int,
           (select count(*) from period where customer_id is null)::int;
end $$;
grant execute on function analytics.sales_summary(uuid, date, date) to authenticated;

------------------------------------------------------------------------------------------------
-- Operations & Resource: stock, assets and staff as they stand today.

create function analytics.resource_summary(p_business_id uuid)
returns table (stocked_items int, low_stock_items int, out_of_stock_items int, stock_value numeric,
               assets_in_use int, assets_value numeric, assets_needing_attention int,
               active_staff int, monthly_pay numeric)
language plpgsql stable set search_path = '' as $$
declare
  sees_staff boolean := authz.has_business_permission(p_business_id, 'people.view');
begin
  perform authz.require_business_permission(p_business_id, 'analytics.view');

  return query
    with stock as (
      select p.stock_on_hand, p.reorder_level, p.cost_price
        from records.products p
       where p.business_id = p_business_id and p.track_stock and p.is_active
    ), owned as (
      select a.condition, coalesce(a.current_value, a.purchase_value) as worth
        from operations.assets a
       where a.business_id = p_business_id and a.status = 'in_use'
    ), people as (
      select s.pay_amount, s.pay_period
        from operations.staff s
       where s.business_id = p_business_id and s.status = 'active'
    )
    select (select count(*) from stock)::int,
           (select count(*) from stock where stock_on_hand > 0 and reorder_level is not null and stock_on_hand <= reorder_level)::int,
           (select count(*) from stock where stock_on_hand <= 0)::int,
           (select coalesce(sum(stock_on_hand * cost_price), 0) from stock where cost_price is not null and stock_on_hand > 0)::numeric,
           (select count(*) from owned)::int,
           (select coalesce(sum(worth), 0) from owned)::numeric,
           (select count(*) from owned where condition in ('poor', 'out_of_service'))::int,
           case when sees_staff then (select count(*) from people)::int end,
           -- A monthly total only when every active person is paid monthly, so nothing is guessed.
           case when sees_staff and exists (select 1 from people)
                 and not exists (select 1 from people where pay_period is distinct from 'month')
                then (select sum(pay_amount) from people)::numeric end;
end $$;
grant execute on function analytics.resource_summary(uuid) to authenticated;

------------------------------------------------------------------------------------------------
-- Business Performance & Health: where the plan stands. Null for someone who cannot see the plan.

create function analytics.plan_summary(p_business_id uuid)
returns table (active_goals int, goals_at_risk int, open_tasks int, overdue_tasks int, blocked_tasks int,
               active_projects int, last_review_on date)
language plpgsql stable set search_path = '' as $$
declare
  today date := plan.business_today(p_business_id);
begin
  perform authz.require_business_permission(p_business_id, 'analytics.view');
  if not authz.has_business_permission(p_business_id, 'plan.view') then
    return query select null::int, null::int, null::int, null::int, null::int, null::int, null::date;
    return;
  end if;

  return query
    select (select count(*) from plan.goals g where g.business_id = p_business_id and g.status in ('active', 'at_risk'))::int,
           (select count(*) from plan.goals g where g.business_id = p_business_id and g.status = 'at_risk')::int,
           (select count(*) from plan.tasks t where t.business_id = p_business_id and t.status in ('not_started', 'in_progress', 'blocked'))::int,
           (select count(*) from plan.tasks t where t.business_id = p_business_id and t.status in ('not_started', 'in_progress', 'blocked') and t.due_on < today)::int,
           (select count(*) from plan.tasks t where t.business_id = p_business_id and t.status = 'blocked')::int,
           (select count(*) from plan.projects p where p.business_id = p_business_id and p.status in ('planned', 'active', 'on_hold'))::int,
           (select max(r.period_end) from plan.reviews r where r.business_id = p_business_id);
end $$;
grant execute on function analytics.plan_summary(uuid) to authenticated;
