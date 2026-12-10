import { healthChecks } from './health';
import type { Kpi, PlanSummary, ResourceSummary } from './models';

const kpi = (code: string, value: number | null, status: Kpi['status'] = 'actual'): Kpi => ({
  code,
  name: code,
  explanation: '',
  formulaText: '',
  requiredData: '',
  unit: 'money',
  isHighlight: false,
  value,
  status,
  note: null,
});

const money = (amount: number) => `P${amount}`;
const resources: ResourceSummary = { stockedItems: 0, lowStockItems: 0, outOfStockItems: 0, stockValue: 0, assetsInUse: 0, assetsValue: 0, assetsNeedingAttention: 0, activeStaff: null, monthlyPay: null };
const plan: PlanSummary = { activeGoals: 1, goalsAtRisk: 0, openTasks: 0, overdueTasks: 0, blockedTasks: 0, activeProjects: 0, lastReviewOn: '2026-12-01' };
const base = { previous: [] as Kpi[], resources: null, plan: null, today: '2026-12-10', money };
const find = (checks: ReturnType<typeof healthChecks>, id: string) => checks.find((check) => check.id === id);

describe('health checks (Business Performance & Health)', () => {
  it('says plainly when there is not enough data, rather than guessing', () => {
    const checks = healthChecks({ ...base, current: [kpi('revenue', 0), kpi('expenses', 0)] });
    expect(find(checks, 'profit')?.tone).toBe('unknown');
    expect(find(checks, 'trend')?.tone).toBe('unknown');
    expect(find(checks, 'stock')).toBeUndefined();
    expect(find(checks, 'plan')).toBeUndefined();
  });

  it('flags costs above sales and a thin margin', () => {
    expect(find(healthChecks({ ...base, current: [kpi('revenue', 100), kpi('expenses', 150)] }), 'profit')).toMatchObject({ tone: 'concern', detail: 'Expenses are P50 more than sales this period.' });
    expect(find(healthChecks({ ...base, current: [kpi('revenue', 100), kpi('expenses', 95)] }), 'profit')?.tone).toBe('watch');
    expect(find(healthChecks({ ...base, current: [kpi('revenue', 100), kpi('expenses', 50)] }), 'profit')?.tone).toBe('good');
  });

  it('compares sales with the period before', () => {
    const trend = (now: number, before: number) => find(healthChecks({ ...base, current: [kpi('revenue', now), kpi('expenses', 0)], previous: [kpi('revenue', before)] }), 'trend');
    expect(trend(70, 100)).toMatchObject({ tone: 'concern', detail: 'Sales are down 30% on the period before.' });
    expect(trend(90, 100)?.tone).toBe('watch');
    expect(trend(120, 100)).toMatchObject({ tone: 'good', detail: 'Sales are up 20% on the period before.' });
  });

  it('checks stock, assets, the plan and reviews when they exist', () => {
    const checks = healthChecks({
      ...base,
      current: [],
      resources: { ...resources, stockedItems: 4, outOfStockItems: 1, lowStockItems: 2, assetsInUse: 3, assetsNeedingAttention: 1 },
      plan: { ...plan, openTasks: 6, overdueTasks: 2, blockedTasks: 1, lastReviewOn: '2026-10-01' },
    });
    expect(find(checks, 'stock')).toMatchObject({ tone: 'concern', detail: '1 out of stock, 2 running low.' });
    expect(find(checks, 'assets')?.tone).toBe('watch');
    expect(find(checks, 'plan')).toMatchObject({ tone: 'watch', detail: '6 open tasks, 2 overdue, 1 blocked.' });
    expect(find(checks, 'review')?.tone).toBe('concern');
  });

  it('suggests a first review when there has been none', () => {
    expect(find(healthChecks({ ...base, current: [], plan: { ...plan, lastReviewOn: null } }), 'review')?.tone).toBe('watch');
  });

  it('leaves out figures marked unavailable', () => {
    expect(find(healthChecks({ ...base, current: [kpi('revenue', 100, 'unavailable'), kpi('expenses', 50)] }), 'profit')?.tone).toBe('unknown');
  });
});
