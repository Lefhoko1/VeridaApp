import type { BreakdownDimension, BreakdownRow, CompletenessItem, Kpi, MonthlyPoint, PlanSummary, RecentActivity, ResourceSummary, SalesSummary } from './models';

type DateRange = { from: string; to: string };

export interface AnalyticsRepository {
  computeKpis(businessId: string, range: DateRange): Promise<Kpi[]>;
  monthlySeries(businessId: string, months: number): Promise<MonthlyPoint[]>;
  recentActivity(businessId: string, limit: number): Promise<RecentActivity[]>;
  // How many records recent activity draws from: recorded sales, expenses and activities.
  recordCount(businessId: string): Promise<number>;
  dataCompleteness(businessId: string, range: DateRange): Promise<CompletenessItem[]>;
  // Insights in four areas.
  breakdown(businessId: string, range: DateRange, dimension: BreakdownDimension): Promise<BreakdownRow[]>;
  salesSummary(businessId: string, range: DateRange): Promise<SalesSummary>;
  resourceSummary(businessId: string): Promise<ResourceSummary>;
  planSummary(businessId: string): Promise<PlanSummary>;
}
