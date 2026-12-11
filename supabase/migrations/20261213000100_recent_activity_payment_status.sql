-- The Overview's recent activity shows whether each sale or expense is paid, as in the design. The
-- status is worked out from the balances, never stored: 'paid' when nothing is outstanding,
-- 'partly_paid' when some has been paid, otherwise 'unpaid'. Activities have no status.
-- The return type changes, so the function is replaced rather than altered.
drop function analytics.recent_activity(uuid, int);

create function analytics.recent_activity(p_business_id uuid, p_limit int default 5)
returns table (
  id uuid, kind text, occurred_on date, label text, amount numeric,
  quantity numeric, unit text, created_at timestamptz, payment_status text
)
language plpgsql stable set search_path = '' as $$
begin
  perform authz.require_business_permission(p_business_id, 'records.view');

  return query
    select * from (
      select s.id, 'sale'::text, s.occurred_on, s.item_name, s.total_amount::numeric,
             s.quantity::numeric, s.unit, s.created_at,
             case when coalesce(b.outstanding, s.total_amount) <= 0 then 'paid'
                  when coalesce(b.paid, 0) > 0 then 'partly_paid'
                  else 'unpaid' end
        from records.sales_transactions s
        left join records.sale_balances b on b.sale_id = s.id
       where s.business_id = p_business_id and s.status = 'recorded'
      union all
      select x.id, 'expense'::text, x.occurred_on, x.category, x.amount::numeric,
             x.quantity::numeric, x.unit, x.created_at,
             case when coalesce(b.outstanding, x.amount) <= 0 then 'paid'
                  when coalesce(b.paid, 0) > 0 then 'partly_paid'
                  else 'unpaid' end
        from records.expenses x
        left join records.expense_balances b on b.expense_id = x.id
       where x.business_id = p_business_id and x.status = 'recorded'
      union all
      select r.id, 'activity'::text, r.occurred_on, t.name, null::numeric,
             r.quantity::numeric, r.unit, r.created_at, null::text
        from operations.activity_records r
        join platform.activity_types t on t.id = r.activity_type_id
       where r.business_id = p_business_id and r.status = 'recorded'
    ) feed
    order by 3 desc, 8 desc
    limit greatest(p_limit, 1);
end $$;

grant execute on function analytics.recent_activity(uuid, int) to authenticated;
