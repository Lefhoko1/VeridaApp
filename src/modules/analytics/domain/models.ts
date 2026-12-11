export type KpiStatus = 'actual' | 'estimated' | 'unavailable';
export type KpiUnit = 'money' | 'count' | 'percent' | 'grams' | 'quantity';

export type Kpi = {
  code: string;
  name: string;
  explanation: string;
  formulaText: string;
  requiredData: string;
  unit: KpiUnit;
  isHighlight: boolean;
  value: number | null;
  status: KpiStatus;
  note: string | null;
};

export type MonthlyPoint = { month: string; revenue: number; expenses: number };

export type RecentActivity = {
  id: string;
  kind: 'sale' | 'expense' | 'activity';
  occurredOn: string;
  label: string;
  amount: number | null;
  quantity: number | null;
  unit: string | null;
  // Worked out from the balances by the database; activities have none.
  paymentStatus: RecentPaymentStatus | null;
};

export type RecentPaymentStatus = 'paid' | 'partly_paid' | 'unpaid';

export type CompletenessItem = { item: string; label: string; isStarted: boolean };

// FR-E24: an insight says plainly whether it is a fact, a reading of the facts, or advice.
export type InsightKind = 'fact' | 'interpretation' | 'recommendation' | 'data_quality';

export type Insight = {
  id: string;
  kind: InsightKind;
  title: string;
  body: string;
  // FR-E23: the data and reporting period behind the insight.
  evidence: string;
  // The measure it is about, if any, so an action planned from it can link back (Plan journey 5.3).
  kpiCode: string | null;
};

// ---------------------------------------------------------------------------------------------
// Insights in four areas.

export type BreakdownDimension = 'product' | 'sale_category' | 'customer' | 'expense_category' | 'supplier' | 'activity';

// One line of what made up a total. For activities the total is a quantity, not money.
export type BreakdownRow = { label: string; total: number; entries: number };

export type SalesSummary = {
  salesCount: number;
  averageSale: number | null;
  customersBuying: number;
  repeatCustomers: number;
  newCustomers: number;
  salesWithoutCustomer: number;
};

// Staff figures are null for someone who may not see staff; monthly pay is null unless all are paid monthly.
export type ResourceSummary = {
  stockedItems: number;
  lowStockItems: number;
  outOfStockItems: number;
  stockValue: number;
  assetsInUse: number;
  assetsValue: number;
  assetsNeedingAttention: number;
  activeStaff: number | null;
  monthlyPay: number | null;
};

// Null throughout for someone who cannot see the plan.
export type PlanSummary = {
  activeGoals: number | null;
  goalsAtRisk: number | null;
  openTasks: number | null;
  overdueTasks: number | null;
  blockedTasks: number | null;
  activeProjects: number | null;
  lastReviewOn: string | null;
};
