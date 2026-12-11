import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { formatDate, formatMonth, formatMoney, formatQuantity, todayIso } from '@/core/format/format';
import { businessScope } from '@/core/query/queryClient';
import { useActiveBusiness, useBusinessLogoUrl } from '@/modules/business';

import { HEALTH_LABELS, healthChecks, type HealthTone } from '../../domain/health';
import { generateInsights } from '../../domain/insights';
import type { BreakdownDimension, BreakdownRow, Insight, InsightKind, Kpi } from '../../domain/models';
import { buildCustomPeriod, buildPeriod, previousPeriod, type PeriodKey, type ReportingPeriod } from '../../domain/period';
import { useAnalyticsDependencies } from '../di';
import { formatKpiValue, KPI_STATUS } from './kpiFormat';

const CHART_MONTHS = 6;

// A custom period applies only once its dates are valid, so a half-typed date never queries.
function usePeriod() {
  const [key, setKey] = useState<PeriodKey>('last30');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const today = todayIso();

  const custom = useMemo(() => buildCustomPeriod(customFrom, customTo, today), [customFrom, customTo, today]);
  const period = useMemo((): ReportingPeriod => {
    if (key !== 'custom') return buildPeriod(key, today);
    return typeof custom === 'string' ? buildPeriod('last30', today) : custom;
  }, [key, custom, today]);

  return {
    period,
    periodKey: key,
    setPeriodKey: setKey,
    customFrom,
    setCustomFrom,
    customTo,
    setCustomTo,
    customError: key === 'custom' && typeof custom === 'string' && (customFrom !== '' || customTo !== '') ? custom : null,
  };
}

function presentKpi(kpi: Kpi, currency: string) {
  return {
    ...kpi,
    display: kpi.value === null ? '—' : formatKpiValue(kpi, kpi.value, currency),
    statusChip: KPI_STATUS[kpi.status],
  };
}

export type PresentedKpi = ReturnType<typeof presentKpi>;

export function useDashboardViewModel() {
  const { analytics } = useAnalyticsDependencies();
  const { business, industry, can } = useActiveBusiness();
  const queryClient = useQueryClient();
  const periodControl = usePeriod();
  const { period } = periodControl;
  const scope = [...businessScope(business.id), 'analytics'];
  const range = { from: period.from, to: period.to };
  const allowed = can('analytics.view');

  const kpis = useQuery({
    queryKey: [...scope, 'kpis', range],
    queryFn: () => analytics.computeKpis(business.id, range),
    enabled: allowed,
  });
  // The period before, shared with Insights, so the Overview can say what changed.
  const before = previousPeriod(period);
  const previous = useQuery({
    queryKey: [...scope, 'kpis', { from: before.from, to: before.to }],
    queryFn: () => analytics.computeKpis(business.id, { from: before.from, to: before.to }),
    enabled: allowed,
  });
  const logoUrl = useBusinessLogoUrl();
  const recent = useQuery({
    queryKey: [...scope, 'recent'],
    queryFn: () => analytics.recentActivity(business.id, 5),
    enabled: can('records.view'),
  });
  const recordCount = useQuery({
    queryKey: [...scope, 'record-count'],
    queryFn: () => analytics.recordCount(business.id),
    enabled: can('records.view'),
  });
  const completeness = useQuery({
    queryKey: [...scope, 'completeness', range],
    queryFn: () => analytics.dataCompleteness(business.id, range),
    enabled: allowed,
  });

  const presented = (kpis.data ?? []).map((kpi) => presentKpi(kpi, business.currency));
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const revenue = presented.find((kpi) => kpi.code === 'revenue')?.value ?? 0;
  const expenses = presented.find((kpi) => kpi.code === 'expenses')?.value ?? 0;
  const barMax = Math.max(revenue, expenses, 1);
  const insights = useMemo(
    () =>
      kpis.data && previous.data
        ? pickReadings(
            generateInsights({
              current: kpis.data,
              previous: previous.data,
              period,
              formatValue: (kpi, value) => formatKpiValue(kpi, value, business.currency),
            }),
          )
        : [],
    [kpis.data, previous.data, period, business.currency],
  );
  const balance = presented.find((kpi) => kpi.code === 'recorded_balance') ?? null;
  const recordsCaptured = presented.find((kpi) => kpi.code === 'records_captured')?.value ?? null;
  const started = (completeness.data ?? []).filter((item) => item.isStarted).length;

  return {
    businessName: business.name,
    logoUrl,
    isInactive: business.status !== 'active',
    chartTitle: industry?.chartTitle ?? 'Business activity',
    // Before permissions arrive `allowed` is false, so that alone must not show the denied state.
    loading: kpis.isLoading,
    error: kpis.error ? errorMessage(kpis.error) : null,
    refreshing: kpis.isRefetching,
    refresh: () => void queryClient.invalidateQueries({ queryKey: scope }),
    periodControl,
    period,
    highlights: presented.filter((kpi) => kpi.isHighlight),
    otherKpis: presented.filter((kpi) => !kpi.isHighlight),
    // The Overview's sections: the balance has its own card and the record count its own band, so
    // the list of further measures leaves them out.
    balance,
    measures: presented.filter((kpi) => !kpi.isHighlight && !BANDED_CODES.has(kpi.code)),
    insights,
    recordsThisPeriod: recordsCaptured,
    completenessSummary: { started, total: completeness.data?.length ?? 0 },
    bars: {
      hasData: revenue > 0 || expenses > 0,
      revenue: { ratio: revenue / barMax, display: formatMoney(revenue, business.currency) },
      expenses: { ratio: expenses / barMax, display: formatMoney(expenses, business.currency) },
    },
    completeness: completeness.data ?? [],
    recent: recent.data ?? [],
    // How many records the recent ones are drawn from, once counted.
    recordTotal: recordCount.data ?? null,
    money: (amount: number) => formatMoney(amount, business.currency),
    selectedKpi: presented.find((kpi) => kpi.code === selectedCode) ?? null,
    selectKpi: setSelectedCode,
    canCreateRecords: can('records.create'),
  };
}

const BANDED_CODES = new Set(['recorded_balance', 'records_captured']);

// The Overview shows three readings: preferably one of each kind, in the design's order of a fact,
// a reading of it and a word on the data, then advice; the rest of the list fills any gap.
const READING_ORDER: InsightKind[] = ['fact', 'interpretation', 'data_quality', 'recommendation'];
export function pickReadings(insights: Insight[], count = 3): Insight[] {
  const first = READING_ORDER.flatMap((kind) => insights.filter((insight) => insight.kind === kind).slice(0, 1));
  const rest = insights.filter((insight) => !first.includes(insight));
  return [...first, ...rest].slice(0, count);
}

// Insights in four areas, sharing one reporting period.
export const INSIGHT_AREAS = [
  { value: 'financial', label: 'Financial Performance' },
  { value: 'sales', label: 'Sales & Customers' },
  { value: 'operations', label: 'Operations & Resources' },
  { value: 'health', label: 'Performance & Health' },
] as const;
export type InsightArea = (typeof INSIGHT_AREAS)[number]['value'];

// Measures about money; the rest of the business's measures are about its operations.
const FINANCIAL_CODES = ['revenue', 'expenses', 'recorded_balance', 'net_sales', 'cash_received', 'cash_paid', 'receivables', 'payables'];
const NOT_OPERATIONS = new Set([...FINANCIAL_CODES, 'records_captured']);
// Sums over the period, which can be compared with the period before. Amounts owed are a position, not a flow.
const FLOWS = new Set(['revenue', 'expenses', 'recorded_balance', 'net_sales', 'cash_received', 'cash_paid']);

const HEALTH_TONES: Record<HealthTone, 'ok' | 'warn' | 'danger' | 'neutral'> = { good: 'ok', watch: 'warn', concern: 'danger', unknown: 'neutral' };

export function useInsightsViewModel() {
  const { analytics } = useAnalyticsDependencies();
  const { business, can } = useActiveBusiness();
  const queryClient = useQueryClient();
  const periodControl = usePeriod();
  const { period } = periodControl;
  const [area, setArea] = useState<InsightArea>('financial');
  const scope = [...businessScope(business.id), 'analytics'];
  const before = previousPeriod(period);
  const range = { from: period.from, to: period.to };
  const allowed = can('analytics.view');
  const money = (amount: number) => formatMoney(amount, business.currency);

  const current = useQuery({
    queryKey: [...scope, 'kpis', range],
    queryFn: () => analytics.computeKpis(business.id, range),
    enabled: allowed,
  });
  const previous = useQuery({
    queryKey: [...scope, 'kpis', { from: before.from, to: before.to }],
    queryFn: () => analytics.computeKpis(business.id, { from: before.from, to: before.to }),
    enabled: allowed,
  });
  const series = useQuery({
    queryKey: [...scope, 'monthly', CHART_MONTHS],
    queryFn: () => analytics.monthlySeries(business.id, CHART_MONTHS),
    enabled: allowed && area === 'financial',
  });
  // Each area loads only its own breakdowns.
  const BREAKDOWNS: [BreakdownDimension, InsightArea][] = [
    ['expense_category', 'financial'],
    ['sale_category', 'financial'],
    ['product', 'sales'],
    ['customer', 'sales'],
    ['activity', 'operations'],
    ['supplier', 'operations'],
  ];
  const [expenseCategories, saleCategories, products, customers, activities, suppliers] = useQueries({
    queries: BREAKDOWNS.map(([dimension, shownIn]) => ({
      queryKey: [...scope, 'breakdown', dimension, range],
      queryFn: () => analytics.breakdown(business.id, range, dimension),
      enabled: allowed && area === shownIn,
    })),
  });
  const sales = useQuery({
    queryKey: [...scope, 'sales-summary', range],
    queryFn: () => analytics.salesSummary(business.id, range),
    enabled: allowed && area === 'sales',
  });
  const resources = useQuery({
    queryKey: [...scope, 'resources'],
    queryFn: () => analytics.resourceSummary(business.id),
    enabled: allowed && (area === 'operations' || area === 'health'),
  });
  const plan = useQuery({
    queryKey: [...scope, 'plan-summary'],
    queryFn: () => analytics.planSummary(business.id),
    enabled: allowed && area === 'health',
  });
  const completeness = useQuery({
    queryKey: [...scope, 'completeness', range],
    queryFn: () => analytics.dataCompleteness(business.id, range),
    enabled: allowed && area === 'health',
  });

  const insights = useMemo(
    () =>
      current.data && previous.data
        ? generateInsights({
            current: current.data,
            previous: previous.data,
            period,
            formatValue: (kpi, value) => formatKpiValue(kpi, value, business.currency),
          })
        : [],
    [current.data, previous.data, period, business.currency],
  );

  // A measure with its change on the period before, where the two can be compared.
  const tile = (kpi: Kpi) => {
    const presented = presentKpi(kpi, business.currency);
    const earlier = previous.data?.find((item) => item.code === kpi.code);
    let change: string | null = null;
    if (FLOWS.has(kpi.code) && kpi.value !== null && earlier?.value !== null && earlier?.value !== undefined && earlier.value !== 0) {
      const percent = Math.round(((kpi.value - earlier.value) / Math.abs(earlier.value)) * 100);
      change = percent === 0 ? 'Same as the period before' : `${percent > 0 ? 'Up' : 'Down'} ${Math.abs(percent)}% on the period before`;
    }
    return { code: kpi.code, label: kpi.name, value: presented.display, caption: change ?? kpi.note ?? period.label, status: presented.statusChip };
  };
  const kpis = current.data ?? [];
  const byCode = (codes: string[]) => codes.flatMap((code) => kpis.filter((kpi) => kpi.code === code)).map(tile);

  // Bars against the largest line, so the biggest reads as full.
  const bars = (query: { data?: BreakdownRow[] } | undefined, format: (row: BreakdownRow) => string) => {
    const rows = query?.data ?? [];
    const max = Math.max(...rows.map((row) => row.total), 1);
    return rows.map((row) => ({ label: row.label, ratio: row.total / max, value: format(row) }));
  };
  const moneyLine = (row: BreakdownRow) => `${money(row.total)} · ${row.entries}`;

  const s = sales.data;
  const r = resources.data;

  return {
    loading: current.isLoading || previous.isLoading,
    error: current.error || previous.error ? errorMessage(current.error ?? previous.error) : null,
    refreshing: current.isRefetching,
    refresh: () => void queryClient.invalidateQueries({ queryKey: scope }),
    periodControl,
    period,
    area,
    setArea: (value: string) => setArea(value as InsightArea),
    areas: INSIGHT_AREAS,
    insights,
    // Plan journey 5.3: someone who works on tasks can turn an insight into planned actions.
    canPlan: can('plan.tasks'),

    financial: {
      tiles: byCode(FINANCIAL_CODES),
      chart: (series.data ?? []).map((point) => ({ key: point.month, label: formatMonth(point.month), primary: point.revenue, secondary: point.expenses })),
      hasChartData: (series.data ?? []).some((point) => point.revenue > 0 || point.expenses > 0),
      expenseCategories: bars(expenseCategories, moneyLine),
      saleCategories: bars(saleCategories, moneyLine),
    },

    sales: {
      loading: sales.isLoading,
      tiles: s
        ? [
            { label: 'Sales recorded', value: formatQuantity(s.salesCount) },
            { label: 'Average sale', value: s.averageSale === null ? '—' : money(s.averageSale) },
            { label: 'Customers who bought', value: formatQuantity(s.customersBuying) },
            { label: 'Came back to buy again', value: formatQuantity(s.repeatCustomers) },
            { label: 'New customers', value: formatQuantity(s.newCustomers) },
          ]
        : [],
      owed: byCode(['receivables']),
      // Sales without a customer can't show who buys, so the screen says how many there were.
      unnamedSales: s && s.salesWithoutCustomer > 0 ? s.salesWithoutCustomer : 0,
      products: bars(products, moneyLine),
      customers: bars(customers, moneyLine),
    },

    operations: {
      loading: resources.isLoading,
      kpis: kpis.filter((kpi) => !NOT_OPERATIONS.has(kpi.code)).map(tile),
      activities: bars(activities, (row) => `${formatQuantity(row.total)} · ${row.entries} records`),
      suppliers: bars(suppliers, moneyLine),
      stock:
        r && r.stockedItems > 0
          ? [
              { label: 'Items you keep count of', value: formatQuantity(r.stockedItems) },
              { label: 'Running low', value: formatQuantity(r.lowStockItems), warn: r.lowStockItems > 0 },
              { label: 'Out of stock', value: formatQuantity(r.outOfStockItems), warn: r.outOfStockItems > 0 },
              { label: 'Stock value at cost', value: money(r.stockValue) },
            ]
          : null,
      assets:
        r && r.assetsInUse > 0
          ? [
              { label: 'Assets in use', value: formatQuantity(r.assetsInUse) },
              { label: 'Worth', value: money(r.assetsValue) },
              { label: 'Need attention', value: formatQuantity(r.assetsNeedingAttention), warn: r.assetsNeedingAttention > 0 },
            ]
          : null,
      staff:
        r && r.activeStaff !== null && r.activeStaff > 0
          ? [{ label: 'Staff working', value: formatQuantity(r.activeStaff) }, ...(r.monthlyPay !== null ? [{ label: 'Monthly pay', value: money(r.monthlyPay) }] : [])]
          : null,
    },

    health: {
      loading: plan.isLoading || resources.isLoading,
      checks: healthChecks({ current: kpis, previous: previous.data ?? [], resources: r ?? null, plan: plan.data ?? null, today: todayIso(), money }).map((check) => ({
        ...check,
        label: HEALTH_LABELS[check.tone],
        pill: HEALTH_TONES[check.tone],
      })),
      lastReview: plan.data?.lastReviewOn ? formatDate(plan.data.lastReviewOn) : null,
      missingData: (completeness.data ?? []).filter((item) => !item.isStarted).map((item) => item.label),
    },
  };
}
