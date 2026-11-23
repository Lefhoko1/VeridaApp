import { formatMoney, formatQuantity, todayIso } from '@/core/format/format';
import type { SupabaseClient } from '@/core/supabase/client';
import { SupabaseBusinessFileStore } from '@/core/supabase/businessFileStore';
import { createAccountDependencies } from '@/modules/account';
import { createAdministrationDependencies } from '@/modules/administration';
import { createAnalyticsDependencies, type AnalyticsRepository, type Kpi } from '@/modules/analytics';
import { createAssistantDependencies, createReceiptReader, type BusinessFact, type BusinessFactsProvider } from '@/modules/assistant';
import { createBusinessDependencies } from '@/modules/business';
import { createLearningDependencies } from '@/modules/learning';
import { createNotificationsDependencies } from '@/modules/notifications';
import { ACTIVITY_STATUS_LABELS, createOperationsDependencies, type RelatedRecordsSource } from '@/modules/operations';
import { createPlanDependencies, type PlanLinkSource } from '@/modules/plan';
import { createRecordsDependencies, type ActivityFeedSource } from '@/modules/records';

const FACT_PERIOD_DAYS = 30;

function daysBefore(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function displayKpi(kpi: Kpi, currency: string): string | null {
  if (kpi.value === null) return null;
  switch (kpi.unit) {
    case 'money':
      return formatMoney(kpi.value, currency);
    case 'percent':
      return `${kpi.value}%`;
    case 'grams':
      return `${kpi.value} g`;
    default:
      return formatQuantity(kpi.value);
  }
}

// Connects the assistant to the analytics service: the only place these two modules meet.
function createBusinessFactsProvider(analytics: AnalyticsRepository): BusinessFactsProvider {
  return async ({ businessId, currency }) => {
    const to = todayIso();
    const kpis = await analytics.computeKpis(businessId, { from: daysBefore(to, FACT_PERIOD_DAYS - 1), to });
    const facts: BusinessFact[] = kpis.map((kpi) => ({
      code: kpi.code,
      name: kpi.name,
      display: displayKpi(kpi, currency),
      value: kpi.value,
      status: kpi.status,
      explanation: kpi.explanation,
      note: kpi.note,
    }));
    return { periodLabel: `the last ${FACT_PERIOD_DAYS} days`, facts };
  };
}

type RecordsDependencies = ReturnType<typeof createRecordsDependencies>;
type BusinessDependencies = ReturnType<typeof createBusinessDependencies>;

const RELATED_DAYS = 90;

// Connects activities to the records and people they can point to: the only place operations
// meets records. A link never copies an amount, so the labels name the record only.
function createRelatedRecordsSource(records: RecordsDependencies, business: BusinessDependencies | null): RelatedRecordsSource {
  const from = () => daysBefore(todayIso(), RELATED_DAYS);
  return {
    members: async (businessId) => (business ? (await business.memberships.listMembers(businessId)).map((m) => ({ id: m.userId, label: m.fullName || m.email })) : []),
    sales: async (businessId) =>
      (await records.sales.list(businessId, { from: from() }))
        .filter((sale) => sale.status === 'recorded')
        .map((sale) => ({ id: sale.id, label: `${sale.occurredOn} · ${sale.itemName}` })),
    expenses: async (businessId) =>
      (await records.expenses.list(businessId, { from: from() }))
        .filter((expense) => expense.status === 'recorded')
        .map((expense) => ({ id: expense.id, label: `${expense.occurredOn} · ${expense.description}` })),
    products: async (businessId) =>
      (await records.products.list(businessId)).filter((product) => product.isActive).map((product) => ({ id: product.id, label: product.name })),
  };
}

type OperationsDependencies = ReturnType<typeof createOperationsDependencies>;

// Connects Plan to the records a task can be about (Plan section 4.3): the only place plan meets
// records and operations. As for activities, a link names the record and never copies an amount.
function createPlanLinkSource(records: RecordsDependencies, operations: OperationsDependencies): PlanLinkSource {
  const related = createRelatedRecordsSource(records, null);
  return {
    sales: related.sales,
    expenses: related.expenses,
    products: related.products,
    activities: async (businessId) =>
      (await operations.activities.list(businessId, { from: daysBefore(todayIso(), RELATED_DAYS) }))
        .filter((activity) => activity.status !== 'voided' && activity.status !== 'cancelled')
        .map((activity) => ({ id: activity.id, label: `${activity.occurredOn} · ${activity.activityName}` })),
  };
}

export function createAppDependencies(client: SupabaseClient) {
  const analytics = createAnalyticsDependencies(client);
  // Receipts, product photos and logos: one store, shared by the modules that attach files.
  const files = new SupabaseBusinessFileStore(client);
  const business = createBusinessDependencies(client, files);
  // Records reads receipts through the assistant's AI service, and lists activities beside sales
  // and expenses (records change request REC-02); this is where they meet. Operations in turn
  // links activities to records, so the feed looks operations up only when it is used.
  let operations: OperationsDependencies | null = null;
  const activityFeed: ActivityFeedSource = async (businessId, filter) => {
    if (!operations) return [];
    const [list, types] = await Promise.all([operations.activities.list(businessId, filter), operations.activities.listTypes(businessId)]);
    const groups = new Map(types.map((type) => [type.id, type.groupName]));
    return list.map((activity) => ({
      id: activity.id,
      occurredOn: activity.occurredOn,
      name: activity.activityName,
      groupName: groups.get(activity.activityTypeId) ?? '',
      quantity: activity.quantity,
      unit: activity.unit,
      status: activity.status,
      statusLabel: ACTIVITY_STATUS_LABELS[activity.status],
      voided: activity.status === 'voided' || activity.status === 'cancelled',
    }));
  };
  const records = createRecordsDependencies(client, { files, receipts: createReceiptReader(client), activityFeed });
  operations = createOperationsDependencies(client, files, createRelatedRecordsSource(records, business));
  return {
    account: createAccountDependencies(client),
    business,
    records,
    operations: operations as OperationsDependencies,
    analytics,
    learning: createLearningDependencies(client),
    assistant: createAssistantDependencies(client, createBusinessFactsProvider(analytics.analytics)),
    notifications: createNotificationsDependencies(client),
    administration: createAdministrationDependencies(client),
    plan: createPlanDependencies(client, createPlanLinkSource(records, operations), files),
  };
}

export type AppDependencies = ReturnType<typeof createAppDependencies>;
