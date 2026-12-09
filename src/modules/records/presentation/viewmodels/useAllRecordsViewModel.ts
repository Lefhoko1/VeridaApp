import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { formatMoney, formatQuantity, todayIso } from '@/core/format/format';
import { usePagination } from '@/core/lists/pagination';
import { businessScope } from '@/core/query/queryClient';
import { rangeStart, type DateRangeKey } from '@/core/time/dateRange';
import { useActiveBusiness } from '@/modules/business';

import { PAYMENT_STATUS_LABELS, RECORD_TYPE_LABELS, mergeFeed, paymentStatus, type FeedItem, type RecordType } from '../../domain/payments';
import { useRecordsDependencies } from '../di';

const ALL_TYPES: RecordType[] = ['sale', 'expense', 'activity'];

export type FeedRow = {
  key: string;
  type: RecordType;
  id: string;
  typeLabel: string;
  title: string;
  occurredOn: string;
  category: string;
  // REC-07: money for sales and expenses, a quantity for activities.
  figure: string;
  status: string | null;
  voided: boolean;
  // A sale's or expense's money, once its payments have loaded.
  money: { total: string; paid: string; refunded: string; outstanding: string } | null;
};

// REC-01 to REC-07: sales, expenses and activities in one list, the default Records view, with one
// search and filters for type, category and date.
export function useAllRecordsViewModel() {
  const { sales, expenses, categories, payments, activityFeed } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const queryClient = useQueryClient();
  const scope = businessScope(business.id);
  const [types, setTypes] = useState<RecordType[]>([]);
  const [search, setSearch] = useState('');
  const [categoryChoices, setCategories] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<DateRangeKey>('all');
  const enabled = can('records.view');

  const filter = useMemo(() => ({ search: search.trim() || undefined, from: rangeStart(dateRange, todayIso()) }), [search, dateRange]);
  const shown = (type: RecordType) => types.length === 0 || types.includes(type);

  const saleList = useQuery({ queryKey: [...scope, 'sales', 'all-records', filter], queryFn: () => sales.list(business.id, filter), enabled: enabled && shown('sale') });
  const expenseList = useQuery({ queryKey: [...scope, 'expenses', 'all-records', filter], queryFn: () => expenses.list(business.id, filter), enabled: enabled && shown('expense') });
  const activityList = useQuery({ queryKey: [...scope, 'activities', 'all-records', filter], queryFn: () => activityFeed(business.id, filter), enabled: enabled && shown('activity') });
  const saleIds = (saleList.data ?? []).map((sale) => sale.id);
  const expenseIds = (expenseList.data ?? []).map((expense) => expense.id);
  const saleBalances = useQuery({ queryKey: [...scope, 'sales', 'balances', saleIds], queryFn: () => payments.saleBalances(saleIds), enabled: saleIds.length > 0 });
  const expenseBalances = useQuery({ queryKey: [...scope, 'expenses', 'balances', expenseIds], queryFn: () => payments.expenseBalances(expenseIds), enabled: expenseIds.length > 0 });
  const saleCategories = useQuery({ queryKey: [...scope, 'categories', 'sale'], queryFn: () => categories.listOptions(business.id, 'sale') });
  const expenseCategories = useQuery({ queryKey: [...scope, 'categories', 'expense'], queryFn: () => categories.listOptions(business.id, 'expense') });

  const items: FeedItem[] = mergeFeed([
    ...(shown('sale') ? (saleList.data ?? []) : []).map((sale): FeedItem => {
      const balance = saleBalances.data?.get(sale.id);
      return {
        type: 'sale',
        id: sale.id,
        occurredOn: sale.occurredOn,
        title: sale.itemName,
        category: sale.category,
        amount: sale.totalAmount,
        currency: sale.currency,
        voided: sale.status === 'voided',
        paymentStatus: balance ? paymentStatus(balance) : null,
        balance,
        createdAt: sale.createdAt,
      };
    }),
    ...(shown('expense') ? (expenseList.data ?? []) : []).map((expense): FeedItem => {
      const balance = expenseBalances.data?.get(expense.id);
      return {
        type: 'expense',
        id: expense.id,
        occurredOn: expense.occurredOn,
        title: expense.description,
        category: expense.category,
        amount: expense.amount,
        currency: expense.currency,
        voided: expense.status === 'voided',
        paymentStatus: balance ? paymentStatus(balance) : null,
        balance,
        createdAt: expense.createdAt,
      };
    }),
    ...(shown('activity') ? (activityList.data ?? []) : []).map(
      (activity): FeedItem => ({
        type: 'activity',
        id: activity.id,
        occurredOn: activity.occurredOn,
        title: activity.name,
        category: activity.groupName,
        quantity: activity.quantity,
        unit: activity.unit,
        status: activity.statusLabel,
        voided: activity.voided,
      }),
    ),
  ]).filter((item) => categoryChoices.length === 0 || categoryChoices.includes(item.category));

  const rows: FeedRow[] = items.map((item) => ({
    key: `${item.type}-${item.id}`,
    type: item.type,
    id: item.id,
    typeLabel: RECORD_TYPE_LABELS[item.type],
    title: item.title,
    occurredOn: item.occurredOn,
    category: item.category,
    figure:
      item.type === 'activity'
        ? item.quantity === null
          ? '—'
          : `${formatQuantity(item.quantity)}${item.unit ? ` ${item.unit}` : ''}`
        : formatMoney(item.amount, item.currency),
    status: item.type === 'activity' ? item.status : item.paymentStatus ? PAYMENT_STATUS_LABELS[item.type][item.paymentStatus] : null,
    voided: item.voided,
    money:
      item.type !== 'activity' && item.balance
        ? {
            total: formatMoney(item.balance.original, item.currency),
            paid: formatMoney(item.balance.paid, item.currency),
            refunded: formatMoney(item.balance.refunded, item.currency),
            outstanding: formatMoney(item.balance.outstanding, item.currency),
          }
        : null,
  }));

  // The website shows the list a page at a time, and the chosen record beside it.
  const pager = usePagination(rows, JSON.stringify([types, search, categoryChoices, dateRange]));
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Category choices from every type shown, so one filter covers sales, expenses and activities.
  const categoryNames = new Set<string>();
  if (shown('sale')) (saleCategories.data ?? []).forEach((option) => categoryNames.add(option.name));
  if (shown('expense')) (expenseCategories.data ?? []).forEach((option) => categoryNames.add(option.name));
  if (shown('activity')) (activityList.data ?? []).forEach((activity) => activity.groupName && categoryNames.add(activity.groupName));

  const loading = (shown('sale') && saleList.isLoading) || (shown('expense') && expenseList.isLoading) || (shown('activity') && activityList.isLoading);
  const failure = saleList.error ?? expenseList.error ?? activityList.error;
  const isFiltered = types.length > 0 || search !== '' || categoryChoices.length > 0 || dateRange !== 'all';

  return {
    loading,
    error: failure ? errorMessage(failure) : null,
    refreshing: saleList.isRefetching || expenseList.isRefetching || activityList.isRefetching,
    refresh: () => void queryClient.invalidateQueries({ queryKey: scope }),
    canCreate: can('records.create'),
    rows,
    pageRows: pager.items,
    pager,
    selected: rows.find((row) => row.key === selectedKey) ?? null,
    select: (key: string | null) => setSelectedKey(key),
    counts: {
      sales: rows.filter((row) => row.type === 'sale').length,
      expenses: rows.filter((row) => row.type === 'expense').length,
      activities: rows.filter((row) => row.type === 'activity').length,
    },
    types,
    typeOptions: ALL_TYPES.map((type) => ({ value: type, label: `${RECORD_TYPE_LABELS[type]}s` })),
    setTypes: (values: string[]) => setTypes(values as RecordType[]),
    search,
    setSearch,
    categories: categoryChoices,
    setCategories,
    categoryOptions: [...categoryNames].sort().map((name) => ({ value: name, label: name })),
    dateRange,
    setDateRange: (value: string) => setDateRange(value as DateRangeKey),
    isFiltered,
    // REC-06.
    resetFilters() {
      setTypes([]);
      setSearch('');
      setCategories([]);
      setDateRange('all');
    },
  };
}
