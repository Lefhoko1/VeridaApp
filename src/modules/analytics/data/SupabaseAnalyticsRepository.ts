import { z } from 'zod';

import type { SupabaseClient } from '@/core/supabase/client';
import { assertSuccess, nullableNumeric, numeric, parseRows } from '@/core/supabase/response';

import type { BreakdownDimension, BreakdownRow, CompletenessItem, Kpi, MonthlyPoint, PlanSummary, RecentActivity, ResourceSummary, SalesSummary } from '../domain/models';
import type { AnalyticsRepository } from '../domain/repositories';

const kpiSchema = z
  .object({
    code: z.string(),
    name: z.string(),
    explanation: z.string(),
    formula_text: z.string(),
    required_data: z.string(),
    unit_kind: z.enum(['money', 'count', 'percent', 'grams', 'quantity']),
    is_highlight: z.boolean(),
    value: nullableNumeric,
    status: z.enum(['actual', 'estimated', 'unavailable']),
    note: z.string().nullable(),
  })
  .transform(
    (row): Kpi => ({
      code: row.code,
      name: row.name,
      explanation: row.explanation,
      formulaText: row.formula_text,
      requiredData: row.required_data,
      unit: row.unit_kind,
      isHighlight: row.is_highlight,
      value: row.value,
      status: row.status,
      note: row.note,
    }),
  );

const monthlySchema = z.object({ month: z.string(), revenue: numeric, expenses: numeric }).transform((row): MonthlyPoint => row);

const recentSchema = z
  .object({
    id: z.string(),
    kind: z.enum(['sale', 'expense', 'activity']),
    occurred_on: z.string(),
    label: z.string(),
    amount: nullableNumeric,
    quantity: nullableNumeric,
    unit: z.string().nullable(),
    // Optional so the list still loads against a database without the column.
    payment_status: z.enum(['paid', 'partly_paid', 'unpaid']).nullable().optional(),
  })
  .transform(
    (row): RecentActivity => ({
      id: row.id,
      kind: row.kind,
      occurredOn: row.occurred_on,
      label: row.label,
      amount: row.amount,
      quantity: row.quantity,
      unit: row.unit,
      paymentStatus: row.payment_status ?? null,
    }),
  );

const completenessSchema = z
  .object({ item: z.string(), label: z.string(), is_started: z.boolean() })
  .transform((row): CompletenessItem => ({ item: row.item, label: row.label, isStarted: row.is_started }));

const breakdownSchema = z.object({ label: z.string(), total: numeric, entries: numeric }).transform((row): BreakdownRow => row);

const nullableCount = z.coerce.number().nullable();

const salesSummarySchema = z
  .object({
    sales_count: numeric,
    average_sale: nullableNumeric,
    customers_buying: numeric,
    repeat_customers: numeric,
    new_customers: numeric,
    sales_without_customer: numeric,
  })
  .transform(
    (row): SalesSummary => ({
      salesCount: row.sales_count,
      averageSale: row.average_sale,
      customersBuying: row.customers_buying,
      repeatCustomers: row.repeat_customers,
      newCustomers: row.new_customers,
      salesWithoutCustomer: row.sales_without_customer,
    }),
  );

const resourceSummarySchema = z
  .object({
    stocked_items: numeric,
    low_stock_items: numeric,
    out_of_stock_items: numeric,
    stock_value: numeric,
    assets_in_use: numeric,
    assets_value: numeric,
    assets_needing_attention: numeric,
    active_staff: nullableCount,
    monthly_pay: nullableNumeric,
  })
  .transform(
    (row): ResourceSummary => ({
      stockedItems: row.stocked_items,
      lowStockItems: row.low_stock_items,
      outOfStockItems: row.out_of_stock_items,
      stockValue: row.stock_value,
      assetsInUse: row.assets_in_use,
      assetsValue: row.assets_value,
      assetsNeedingAttention: row.assets_needing_attention,
      activeStaff: row.active_staff,
      monthlyPay: row.monthly_pay,
    }),
  );

const planSummarySchema = z
  .object({
    active_goals: nullableCount,
    goals_at_risk: nullableCount,
    open_tasks: nullableCount,
    overdue_tasks: nullableCount,
    blocked_tasks: nullableCount,
    active_projects: nullableCount,
    last_review_on: z.string().nullable(),
  })
  .transform(
    (row): PlanSummary => ({
      activeGoals: row.active_goals,
      goalsAtRisk: row.goals_at_risk,
      openTasks: row.open_tasks,
      overdueTasks: row.overdue_tasks,
      blockedTasks: row.blocked_tasks,
      activeProjects: row.active_projects,
      lastReviewOn: row.last_review_on,
    }),
  );

// A function that returns one row comes back as a list of one.
const firstRow = <T,>(rows: T[]): T => {
  if (!rows[0]) throw new Error('No figures came back.');
  return rows[0];
};

export class SupabaseAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly client: SupabaseClient) {}

  private get db() {
    return this.client.schema('analytics');
  }

  async computeKpis(businessId: string, range: { from: string; to: string }): Promise<Kpi[]> {
    return parseRows(kpiSchema, await this.db.rpc('compute_kpis', { p_business_id: businessId, p_from: range.from, p_to: range.to }));
  }

  async monthlySeries(businessId: string, months: number): Promise<MonthlyPoint[]> {
    return parseRows(monthlySchema, await this.db.rpc('monthly_series', { p_business_id: businessId, p_months: months }));
  }

  async recentActivity(businessId: string, limit: number): Promise<RecentActivity[]> {
    return parseRows(recentSchema, await this.db.rpc('recent_activity', { p_business_id: businessId, p_limit: limit }));
  }

  async recordCount(businessId: string): Promise<number> {
    const count = async (schema: string, table: string) => {
      const response = await this.client.schema(schema).from(table).select('id', { count: 'exact', head: true }).eq('business_id', businessId).eq('status', 'recorded');
      assertSuccess(response);
      return response.count ?? 0;
    };
    const totals = await Promise.all([count('records', 'sales_transactions'), count('records', 'expenses'), count('operations', 'activity_records')]);
    return totals.reduce((sum, value) => sum + value, 0);
  }

  async dataCompleteness(businessId: string, range: { from: string; to: string }): Promise<CompletenessItem[]> {
    return parseRows(completenessSchema, await this.db.rpc('data_completeness', { p_business_id: businessId, p_from: range.from, p_to: range.to }));
  }

  async breakdown(businessId: string, range: { from: string; to: string }, dimension: BreakdownDimension): Promise<BreakdownRow[]> {
    return parseRows(breakdownSchema, await this.db.rpc('breakdown', { p_business_id: businessId, p_from: range.from, p_to: range.to, p_dimension: dimension }));
  }

  async salesSummary(businessId: string, range: { from: string; to: string }): Promise<SalesSummary> {
    return firstRow(parseRows(salesSummarySchema, await this.db.rpc('sales_summary', { p_business_id: businessId, p_from: range.from, p_to: range.to })));
  }

  async resourceSummary(businessId: string): Promise<ResourceSummary> {
    return firstRow(parseRows(resourceSummarySchema, await this.db.rpc('resource_summary', { p_business_id: businessId })));
  }

  async planSummary(businessId: string): Promise<PlanSummary> {
    return firstRow(parseRows(planSummarySchema, await this.db.rpc('plan_summary', { p_business_id: businessId })));
  }
}
