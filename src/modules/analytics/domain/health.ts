import type { Kpi, PlanSummary, ResourceSummary } from './models';

// Business Performance & Health. Each check reads figures already worked out elsewhere, says what
// it saw in plain words, and is marked good, worth watching or a concern. There is no overall
// score: a check without the data it needs says so instead of guessing.
export type HealthTone = 'good' | 'watch' | 'concern' | 'unknown';

export type HealthCheck = { id: string; title: string; tone: HealthTone; detail: string };

export const HEALTH_LABELS: Record<HealthTone, string> = { good: 'Good', watch: 'Watch', concern: 'Needs attention', unknown: 'Not enough data' };

type HealthInput = {
  current: Kpi[];
  previous: Kpi[];
  resources: ResourceSummary | null;
  plan: PlanSummary | null;
  today: string;
  money: (amount: number) => string;
};

const valueOf = (kpis: Kpi[], code: string) => {
  const kpi = kpis.find((item) => item.code === code);
  return kpi && kpi.status !== 'unavailable' ? kpi.value : null;
};

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export function healthChecks({ current, previous, resources, plan, today, money }: HealthInput): HealthCheck[] {
  const checks: HealthCheck[] = [];
  const revenue = valueOf(current, 'revenue');
  const expenses = valueOf(current, 'expenses');

  // Profit: are recorded sales covering recorded costs?
  if (revenue === null || expenses === null || (revenue === 0 && expenses === 0)) {
    checks.push({ id: 'profit', title: 'Sales cover costs', tone: 'unknown', detail: 'Record sales and expenses for this period to see whether sales cover costs.' });
  } else {
    const balance = revenue - expenses;
    const margin = revenue > 0 ? balance / revenue : -1;
    checks.push({
      id: 'profit',
      title: 'Sales cover costs',
      tone: balance < 0 ? 'concern' : margin < 0.1 ? 'watch' : 'good',
      detail: balance < 0 ? `Expenses are ${money(-balance)} more than sales this period.` : `Sales are ${money(balance)} more than expenses this period.`,
    });
  }

  // Sales trend against the period before.
  const before = valueOf(previous, 'revenue');
  if (revenue === null || before === null || before === 0) {
    checks.push({ id: 'trend', title: 'Sales trend', tone: 'unknown', detail: 'There are no sales in the period before to compare with.' });
  } else {
    const change = (revenue - before) / before;
    const size = Math.abs(Math.round(change * 100));
    checks.push({
      id: 'trend',
      title: 'Sales trend',
      tone: change <= -0.2 ? 'concern' : change < -0.05 ? 'watch' : 'good',
      detail: size === 0 ? 'Sales are about the same as the period before.' : `Sales are ${change > 0 ? 'up' : 'down'} ${size}% on the period before.`,
    });
  }

  // Money owed in against money owed out.
  const owedIn = valueOf(current, 'receivables');
  const owedOut = valueOf(current, 'payables');
  if (owedIn !== null && owedOut !== null) {
    checks.push({
      id: 'owed',
      title: 'Money owed',
      tone: owedOut > 0 && owedOut > owedIn + (revenue ?? 0) ? 'concern' : owedIn > (revenue ?? 0) && owedIn > 0 ? 'watch' : 'good',
      detail: owedIn === 0 && owedOut === 0 ? 'Nothing is owed either way.' : `Customers owe you ${money(owedIn)}; you owe suppliers ${money(owedOut)}.`,
    });
  }

  // Stock that has run out or is low.
  if (resources && resources.stockedItems > 0) {
    const out = resources.outOfStockItems;
    const low = resources.lowStockItems;
    checks.push({
      id: 'stock',
      title: 'Stock',
      tone: out > 0 ? 'concern' : low > 0 ? 'watch' : 'good',
      detail: out + low === 0 ? 'Everything you keep count of is above its warning level.' : [out > 0 ? `${out} out of stock` : null, low > 0 ? `${low} running low` : null].filter(Boolean).join(', ') + '.',
    });
  }

  // Equipment and other assets in poor condition.
  if (resources && resources.assetsInUse > 0) {
    const poor = resources.assetsNeedingAttention;
    checks.push({
      id: 'assets',
      title: 'Assets',
      tone: poor > 0 ? 'watch' : 'good',
      detail: poor > 0 ? `${poor} of ${resources.assetsInUse} assets are in poor condition or out of service.` : `All ${resources.assetsInUse} assets in use are in fair condition or better.`,
    });
  }

  // Work in the plan that is late or stuck.
  if (plan && plan.openTasks !== null) {
    const overdue = plan.overdueTasks ?? 0;
    const blocked = plan.blockedTasks ?? 0;
    checks.push({
      id: 'plan',
      title: 'Plan on track',
      tone: overdue >= 5 || (plan.goalsAtRisk ?? 0) > 0 ? 'concern' : overdue + blocked > 0 ? 'watch' : 'good',
      detail:
        plan.openTasks === 0
          ? 'No open tasks.'
          : [`${plan.openTasks} open tasks`, overdue > 0 ? `${overdue} overdue` : null, blocked > 0 ? `${blocked} blocked` : null, plan.goalsAtRisk ? `${plan.goalsAtRisk} goals at risk` : null].filter(Boolean).join(', ') + '.',
    });

    // Reviewing the business regularly.
    const since = plan.lastReviewOn ? daysBetween(plan.lastReviewOn, today) : null;
    checks.push({
      id: 'review',
      title: 'Regular reviews',
      tone: since === null ? 'watch' : since > 45 ? 'concern' : since > 35 ? 'watch' : 'good',
      detail: since === null ? 'No business review yet. A monthly review keeps the plan honest.' : `The last review covered up to ${since} days ago.`,
    });
  }

  return checks;
}
