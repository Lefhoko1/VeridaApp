import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { toCsv } from '@/core/export/csv';
import { shareTextFile } from '@/core/export/shareFile';
import { formatMoney, todayIso } from '@/core/format/format';
import { useForm } from '@/core/forms/useForm';
import { newClientId } from '@/core/ids/newClientId';
import { businessScope } from '@/core/query/queryClient';
import { useFeedback } from '@/design-system';
import { useActiveBusiness } from '@/modules/business';

import { CERTAINTY_LABELS, toCategorySelectOptions, type Expense, type ExpenseInput } from '../../domain/models';
import { PAYMENT_STATUS_LABELS, paymentStatus } from '../../domain/payments';
import { SETTLEMENT_OPTIONS, expenseFormSchema } from '../../domain/validation';
import { useSettlement } from './useSettlement';
import { useRecordsDependencies } from '../di';
import { useFileLinks, useReceipts } from './useReceipt';
import { useRecordFilters } from './useRecordFilters';

export function useExpenseListViewModel() {
  const { expenses, payments } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const filters = useRecordFilters(business.id, 'expense');

  const list = useQuery({
    queryKey: [...businessScope(business.id), 'expenses', filters.filter],
    queryFn: () => expenses.list(business.id, filters.filter),
    enabled: can('records.view'),
  });
  // PAY-11: whether each expense is paid, from its payments.
  const ids = (list.data ?? []).map((expense) => expense.id);
  const balances = useQuery({
    queryKey: [...businessScope(business.id), 'expenses', 'balances', ids],
    queryFn: () => payments.expenseBalances(ids),
    enabled: ids.length > 0,
  });

  const exportCsv = useMutation({
    mutationFn: () =>
      shareTextFile(
        'verida_expenses.csv',
        toCsv(
          ['Date', 'Category', 'Description', 'Amount', 'Quantity', 'Unit', 'Certainty', 'Status', 'Notes'],
          (list.data ?? []).map((item) => [item.occurredOn, item.category, item.description, item.amount, item.quantity, item.unit, item.certainty, item.status, item.notes]),
        ),
        'text/csv',
      ),
    onError: (error) => feedback.error(errorMessage(error)),
  });

  return {
    // isLoading, not isPending: the query stays disabled for a deactivated business.
    loading: list.isLoading,
    refreshing: list.isRefetching,
    error: list.error ? errorMessage(list.error) : null,
    refresh: () => void queryClient.invalidateQueries({ queryKey: [...businessScope(business.id), 'expenses'] }),
    items: list.data ?? [],
    // EXP-01: the certainty in words, in place of a bare "Figure".
    certaintyLabel: (expense: Expense) => CERTAINTY_LABELS[expense.certainty],
    paymentLabel(expenseId: string) {
      const balance = balances.data?.get(expenseId);
      return balance ? PAYMENT_STATUS_LABELS.expense[paymentStatus(balance)] : null;
    },
    filters,
    canCreate: can('records.create'),
    money: (amount: number, currency?: string) => formatMoney(amount, currency ?? business.currency),
    exportCsv: () => exportCsv.mutate(),
  };
}

// FR-G18: values suggested by Ask Verida. The user still reviews and saves them (FR-G20).
// supplier: a supplier's name, when the expense is started from their page.
export type ExpensePrefill = { category?: string; description?: string; amount?: string; quantity?: string; unit?: string; occurredOn?: string; supplier?: string };

export function useExpenseFormViewModel({ expenseId, prefill: { supplier: prefillSupplier, ...prefill } = {}, onDone }: { expenseId?: string; prefill?: ExpensePrefill; onDone: () => void }) {
  const { expenses, categories, suppliers, products } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  // Products & Inventory: an expense can buy stock for one stocked product. null until chosen.
  const [stockProduct, setStockProduct] = useState<string | null>(null);
  const productList = useQuery({ queryKey: [...businessScope(business.id), 'products', 'list', { search: '' }], queryFn: () => products.list(business.id, '') });
  // Section 11: one id for this form, so saving twice records one expense.
  const [clientId] = useState(newClientId);
  // EXP-03: optional; chosen from the list or typed as a new one.
  const [supplier, setSupplier] = useState(prefillSupplier ?? '');
  const settlement = useSettlement('expense');
  const supplierList = useQuery({ queryKey: [...businessScope(business.id), 'suppliers'], queryFn: () => suppliers.list(business.id) });
  const form = useForm(expenseFormSchema, {
    occurredOn: todayIso(),
    category: '',
    description: '',
    amount: '',
    quantity: '',
    unit: '',
    certainty: 'recorded',
    notes: '',
    ...prefill,
  });
  const { reset, setValue } = form;

  const categoriesKey = [...businessScope(business.id), 'categories', 'expense'];

  const existing = useQuery({
    queryKey: [...businessScope(business.id), 'expenses', 'detail', expenseId],
    queryFn: () => expenses.get(expenseId ?? ''),
    enabled: Boolean(expenseId),
  });
  const existingSupplier = supplierList.data?.find((item) => item.id === existing.data?.supplierId)?.name ?? '';
  const categoryOptions = useQuery({
    queryKey: categoriesKey,
    queryFn: () => categories.listOptions(business.id, 'expense'),
  });
  const categoryNames = useMemo(() => categoryOptions.data?.map((option) => option.name), [categoryOptions.data]);

  useEffect(() => {
    if (existing.data) reset(toFormValues(existing.data));
  }, [existing.data, reset]);

  const receipt = useReceipts({
    kind: 'expense',
    existingPaths: expenseId ? existing.data?.receiptPaths : undefined,
    categories: categoryNames ?? [],
    apply(reading) {
      if (reading.occurredOn) setValue('occurredOn', reading.occurredOn);
      const description = reading.description ?? reading.vendor;
      if (description) setValue('description', description);
      if (reading.total !== null) setValue('amount', String(reading.total));
      const category = categoryNames?.find((name) => name.toLowerCase() === reading.category?.toLowerCase());
      if (category) setValue('category', category);
      if (reading.quantity !== null) setValue('quantity', String(reading.quantity));
      if (reading.unit) setValue('unit', reading.unit);
    },
  });

  const availableCategories = categoryNames;
  const suggestedCategory = prefill?.category;
  useEffect(() => {
    if (expenseId || !availableCategories?.[0]) return;
    const suggested = availableCategories.find((name) => name.toLowerCase() === suggestedCategory?.toLowerCase());
    setValue('category', suggested ?? availableCategories[0]);
  }, [expenseId, availableCategories, suggestedCategory, setValue]);

  const finish = async (message: string) => {
    await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
    feedback.success(message);
    onDone();
  };
  const report = { onError: (error: unknown) => feedback.error(errorMessage(error)) };

  const save = useMutation({
    mutationFn: async (input: ExpenseInput) => {
      const name = (supplier || existingSupplier).trim();
      const supplierId = name ? await suppliers.findOrCreate(business.id, name) : null;
      const productId = (stockProduct ?? existing.data?.productId ?? '') || null;
      if (expenseId) {
        await expenses.update(expenseId, { ...input, supplierId, productId });
      } else {
        const id = await expenses.create(business.id, { ...input, supplierId, productId, clientId });
        // EXP-05, PAY-10: money paid now is its own payment, recorded after the expense.
        await settlement.record({ expenseId: id }, input.amount, input.occurredOn);
      }
      // A category typed under "Other" joins the list for next time. The expense is saved either way.
      if (!categoryNames?.includes(input.category)) await categories.add(business.id, 'expense', input.category).catch(() => undefined);
    },
    onSuccess: () => {
      receipt.commit();
      return finish(expenseId ? 'Expense updated.' : settlement.choice === 'none' ? 'Expense recorded. It shows as not paid yet.' : 'Expense and payment recorded.');
    },
    ...report,
  });

  const isVoided = existing.data?.status === 'voided';

  const chosenProduct = stockProduct ?? existing.data?.productId ?? '';
  const stocked = (productList.data ?? []).filter((product) => product.trackStock && (product.isActive || product.id === chosenProduct));

  return {
    // Shown only when the business keeps count of something.
    stockProduct: stocked.length > 0 ? chosenProduct : null,
    setStockProduct: (id: string) => setStockProduct(id),
    stockProductOptions: [{ value: '', label: 'Not stock' }, ...stocked.map((product) => ({ value: product.id, label: `${product.name} (${product.unit})` }))],
    stockNeedsQuantity: Boolean(chosenProduct) && form.values.quantity.trim() === '',
    supplier: supplier || existingSupplier,
    setSupplier,
    supplierOptions: [{ value: '', label: 'No supplier' }, ...(supplierList.data ?? []).filter((item) => item.isActive).map((item) => ({ value: item.name, label: item.name }))],
    settlement: expenseId ? null : settlement,
    settlementOptions: SETTLEMENT_OPTIONS.expense,
    isEditing: Boolean(expenseId),
    loading: Boolean(expenseId) && existing.isPending,
    loadError: existing.error ? errorMessage(existing.error) : null,
    isVoided,
    voidedReason: existing.data?.voidReason ?? null,
    form,
    categoryOptions: toCategorySelectOptions(categoryOptions.data),
    canSave: !isVoided && can(expenseId ? 'records.edit' : 'records.create'),
    saving: save.isPending,
    receipt,
    submit() {
      const input = form.validate();
      if (!input) return;
      if (!expenseId && !settlement.check(input.amount)) return;
      save.mutate({ ...input, receiptPaths: receipt.paths });
    },
  };
}

export function useExpenseDetailViewModel(expenseId: string) {
  const { expenses, suppliers } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const [voidReason, setVoidReason] = useState('');
  const [confirmingVoid, setConfirmingVoid] = useState(false);

  const detail = useQuery({
    queryKey: [...businessScope(business.id), 'expenses', 'detail', expenseId],
    queryFn: () => expenses.get(expenseId),
  });
  const voidExpense = useMutation({
    mutationFn: () => expenses.void(expenseId, voidReason.trim()),
    onSuccess: async () => {
      setConfirmingVoid(false);
      await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
      feedback.success('Expense voided. It no longer counts in your reports.');
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });

  const isVoided = detail.data?.status === 'voided';
  const receiptLinks = useFileLinks(detail.data?.receiptPaths);
  const supplierList = useQuery({ queryKey: [...businessScope(business.id), 'suppliers'], queryFn: () => suppliers.list(business.id), enabled: Boolean(detail.data?.supplierId) });

  return {
    loading: detail.isPending,
    error: detail.error ? errorMessage(detail.error) : null,
    expense: detail.data ?? null,
    supplierName: supplierList.data?.find((item) => item.id === detail.data?.supplierId)?.name ?? null,
    certaintyLabel: detail.data ? CERTAINTY_LABELS[detail.data.certainty] : '',
    receipts: receiptLinks.files,
    isVoided,
    money: (amount: number) => formatMoney(amount, detail.data?.currency ?? business.currency),
    canEdit: !isVoided && can('records.edit'),
    canVoid: !isVoided && can('records.void'),
    confirmingVoid,
    askToVoid: () => setConfirmingVoid(true),
    cancelVoid: () => setConfirmingVoid(false),
    voidReason,
    setVoidReason,
    voiding: voidExpense.isPending,
    confirmVoid: () => voidExpense.mutate(),
  };
}

function toFormValues(expense: Expense) {
  return {
    occurredOn: expense.occurredOn,
    category: expense.category,
    description: expense.description,
    amount: String(expense.amount),
    quantity: expense.quantity === null ? '' : String(expense.quantity),
    unit: expense.unit ?? '',
    certainty: expense.certainty as string,
    notes: expense.notes ?? '',
  };
}
