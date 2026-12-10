import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { useAttachments } from '@/core/files/useAttachment';
import { formatMoney, todayIso } from '@/core/format/format';
import { useForm } from '@/core/forms/useForm';
import { newClientId } from '@/core/ids/newClientId';
import { businessScope } from '@/core/query/queryClient';
import { useFeedback } from '@/design-system';
import { useActiveBusiness } from '@/modules/business';

import {
  CLASSIFICATION_LABELS,
  MONEY_IN,
  MONEY_OUT,
  PAYMENT_STATUS_LABELS,
  describePayment,
  directionOf,
  paymentStatus,
  projectBalance,
  type Balance,
  type Classification,
  type Direction,
  type PaymentKind,
} from '../../domain/payments';
import { paymentFormSchema } from '../../domain/validation';
import { useRecordsDependencies } from '../di';
import { useFileLinks } from './useReceipt';

const toMoney = (amount: number, currency: string) => formatMoney(amount, currency);

export type PaymentFormArgs = {
  // Opened from a sale or expense, or from a payment to refund part of it.
  saleId?: string;
  expenseId?: string;
  kind?: PaymentKind;
  refundOf?: string;
  // A standalone transaction, such as a loan.
  standalone?: boolean;
  onDone: () => void;
};

// Section 7: the universal "Record a payment" form. It shows the record's original amount, what
// was already paid and what remains, and what this payment would leave, before saving.
export function usePaymentFormViewModel({ saleId, expenseId, kind = 'payment', refundOf, standalone, onDone }: PaymentFormArgs) {
  const { payments, sales, expenses, files } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const scope = businessScope(business.id);
  // Section 7: one id for this form, so pressing save twice records one payment.
  const [clientId] = useState(newClientId);
  const fixed = Boolean(saleId || expenseId);
  const form = useForm(paymentFormSchema, {
    mode: standalone ? 'standalone' : 'record',
    recordType: expenseId ? 'expense' : 'sale',
    recordId: saleId ?? expenseId ?? '',
    kind,
    refundOf: refundOf ?? '',
    classification: '',
    occurredOn: todayIso(),
    amount: '',
    method: 'Cash',
    reference: '',
    notes: '',
  });
  const { values, setValue } = form;
  const evidence = useAttachments({ store: files, businessId: business.id, folder: 'receipts', allowPdf: true });

  const methods = useQuery({ queryKey: [...scope, 'payment-methods'], queryFn: () => payments.methods(business.id) });
  // Records that can still take a payment, for choosing one.
  const openSales = useQuery({
    queryKey: [...scope, 'sales', 'open-for-payment'],
    queryFn: async () => {
      const list = (await sales.list(business.id, {})).filter((sale) => sale.status === 'recorded');
      const balances = await payments.saleBalances(list.map((sale) => sale.id));
      return list.map((sale) => ({ id: sale.id, label: `${sale.occurredOn} · ${sale.itemName}`, balance: balances.get(sale.id) }));
    },
    enabled: !fixed && values.mode === 'record' && values.recordType === 'sale',
  });
  const openExpenses = useQuery({
    queryKey: [...scope, 'expenses', 'open-for-payment'],
    queryFn: async () => {
      const list = (await expenses.list(business.id, {})).filter((expense) => expense.status === 'recorded');
      const balances = await payments.expenseBalances(list.map((expense) => expense.id));
      return list.map((expense) => ({ id: expense.id, label: `${expense.occurredOn} · ${expense.description}`, balance: balances.get(expense.id) }));
    },
    enabled: !fixed && values.mode === 'record' && values.recordType === 'expense',
  });

  const recordId = values.recordId;
  const isSale = values.recordType === 'sale';
  const balance = useQuery({
    queryKey: [...scope, 'balance', values.recordType, recordId],
    queryFn: (): Promise<Balance> => (isSale ? payments.saleBalance(recordId) : payments.expenseBalance(recordId)),
    enabled: values.mode === 'record' && Boolean(recordId),
  });
  const recordPayments = useQuery({
    queryKey: [...scope, 'payments', 'for', values.recordType, recordId],
    queryFn: () => payments.listFor(isSale ? { saleId: recordId } : { expenseId: recordId }),
    enabled: values.mode === 'record' && Boolean(recordId),
  });

  const save = useMutation({
    mutationFn: (input: NonNullable<ReturnType<typeof form.validate>>) =>
      payments.create(business.id, {
        kind: input.mode === 'standalone' ? 'payment' : input.kind,
        saleId: input.mode === 'record' && input.recordType === 'sale' ? input.recordId : null,
        expenseId: input.mode === 'record' && input.recordType === 'expense' ? input.recordId : null,
        refundOf: input.mode === 'record' && input.kind === 'refund' && input.refundOf ? input.refundOf : null,
        classification: input.mode === 'standalone' ? (input.classification as Classification) : null,
        occurredOn: input.occurredOn,
        amount: input.amount,
        method: input.method,
        reference: input.reference,
        notes: input.notes,
        receiptPaths: evidence.paths,
        clientId,
      }),
    onSuccess: async () => {
      evidence.commit();
      await queryClient.invalidateQueries({ queryKey: scope });
      feedback.success(values.kind === 'refund' ? 'Refund recorded.' : 'Payment recorded.');
      onDone();
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });

  const amount = Number(values.amount);
  const current = balance.data ?? null;
  const projected = current ? projectBalance(current, values.kind as PaymentKind, amount) : null;
  const currency = current?.currency ?? business.currency;
  const money = (value: number) => toMoney(value, currency);
  const classification = values.classification as Classification | '';
  const recordOptions = (isSale ? openSales.data : openExpenses.data) ?? [];

  return {
    canSave: can('records.create'),
    saving: save.isPending,
    form,
    fixedRecord: fixed,
    isRefund: values.kind === 'refund',
    modeOptions: [
      { value: 'record', label: 'Payment against a sale or expense' },
      { value: 'standalone', label: 'Standalone payment' },
    ],
    setMode: (mode: string) => setValue('mode', mode),
    recordTypeOptions: [
      { value: 'sale', label: 'A sale: money received' },
      { value: 'expense', label: 'An expense: money paid' },
    ],
    setRecordType(type: string) {
      setValue('recordType', type);
      setValue('recordId', '');
    },
    recordOptions: recordOptions
      .filter((option) => values.kind === 'refund' || (option.balance?.outstanding ?? 0) > 0)
      .map((option) => ({ value: option.id, label: option.balance ? `${option.label} · ${money(option.balance.outstanding)} left` : option.label })),
    kindOptions: [
      { value: 'payment', label: isSale ? 'Money received' : 'Money paid' },
      { value: 'refund', label: isSale ? 'Refund to the customer' : 'Refund from the supplier' },
    ],
    // PAY-04: a refund can be against one payment.
    refundOfOptions: [
      { value: '', label: 'Not against one payment' },
      ...(recordPayments.data ?? []).filter((p) => p.kind === 'payment' && p.status === 'recorded').map((p) => ({ value: p.id, label: `${p.occurredOn} · ${money(p.amount)} · ${p.method}` })),
    ],
    classificationOptions: [
      ...MONEY_IN.map((value) => ({ value, label: `${CLASSIFICATION_LABELS[value]} (money in)` })),
      ...MONEY_OUT.map((value) => ({ value, label: `${CLASSIFICATION_LABELS[value]} (money out)` })),
    ],
    standaloneDirection: classification ? (directionOf(classification) === 'in' ? 'Money received' : 'Money paid') : null,
    methodOptions: (methods.data ?? ['Cash']).map((method) => ({ value: method, label: method })),
    // What the record stands at now, and what this payment would leave.
    summary: current
      ? {
          original: money(current.original),
          paid: money(current.paid),
          refunded: current.refunded > 0 ? money(current.refunded) : null,
          outstanding: money(current.outstanding),
          after: projected
            ? values.kind === 'refund'
              ? { label: 'Refunded after this', value: money((projected as { refunded: number }).refunded) }
              : { label: 'Left after this', value: money(projected.outstanding) }
            : null,
          exceeds: projected?.exceeds ?? false,
          exceedsMessage:
            values.kind === 'refund' ? `Only ${money(current.paid - current.refunded)} can be refunded.` : `Only ${money(current.outstanding)} remains to be ${isSale ? 'received' : 'paid'}.`,
        }
      : null,
    previous: (recordPayments.data ?? []).map((p) => ({ id: p.id, label: describePayment(p), amount: money(p.amount), occurredOn: p.occurredOn, method: p.method, voided: p.status === 'voided' })),
    fillRemaining() {
      if (current) setValue('amount', String(values.kind === 'refund' ? current.paid - current.refunded : current.outstanding));
    },
    evidence,
    submit() {
      const input = form.validate();
      if (!input) return;
      if (projected?.exceeds) {
        feedback.error(values.kind === 'refund' ? 'That is more than can be refunded.' : 'That is more than is left to pay.');
        return;
      }
      save.mutate(input);
    },
  };
}

// Every transaction, newest first, in and out.
export function usePaymentListViewModel() {
  const { payments } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const [direction, setDirection] = useState<Direction | ''>('');
  const [search, setSearch] = useState('');
  const filter = { direction: direction || undefined, search: search.trim() || undefined };
  const list = useQuery({ queryKey: [...businessScope(business.id), 'payments', 'list', filter], queryFn: () => payments.list(business.id, filter), enabled: can('records.view') });
  return {
    loading: list.isLoading,
    error: list.error ? errorMessage(list.error) : null,
    refresh: () => void list.refetch(),
    canCreate: can('records.create'),
    canManageMethods: can('business.manage'),
    direction,
    directionOptions: [
      { value: '', label: 'In and out' },
      { value: 'in', label: 'Money received' },
      { value: 'out', label: 'Money paid' },
    ],
    setDirection: (value: string) => setDirection(value as Direction | ''),
    search,
    setSearch,
    items: (list.data ?? []).map((p) => ({
      id: p.id,
      title: describePayment(p),
      detail: [p.occurredOn, p.method, p.reference].filter(Boolean).join(' · '),
      amount: `${p.direction === 'in' ? '+' : '−'}${toMoney(p.amount, p.currency)}`,
      direction: p.direction,
      voided: p.status === 'voided',
    })),
  };
}

export function usePaymentDetailViewModel(paymentId: string) {
  const { payments } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const [confirmingVoid, setConfirmingVoid] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const payment = useQuery({ queryKey: [...businessScope(business.id), 'payments', 'detail', paymentId], queryFn: () => payments.get(paymentId) });
  const receipts = useFileLinks(payment.data?.receiptPaths);
  const voidPayment = useMutation({
    mutationFn: () => payments.void(paymentId, voidReason.trim()),
    onSuccess: async () => {
      setConfirmingVoid(false);
      await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
      feedback.success('Payment voided. The balance is back to what it was.');
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });
  const current = payment.data;
  return {
    loading: payment.isPending,
    error: payment.error ? errorMessage(payment.error) : null,
    payment: current ?? null,
    title: current ? describePayment(current) : '',
    amount: current ? toMoney(current.amount, current.currency) : '',
    classificationLabel: current?.classification ? CLASSIFICATION_LABELS[current.classification] : null,
    receipts: receipts.files,
    canVoid: current?.status === 'recorded' && can('records.void'),
    canRefund: current?.status === 'recorded' && current.kind === 'payment' && Boolean(current.saleId || current.expenseId) && can('records.create'),
    confirmingVoid,
    askToVoid: () => setConfirmingVoid(true),
    cancelVoid: () => setConfirmingVoid(false),
    voidReason,
    setVoidReason,
    voiding: voidPayment.isPending,
    confirmVoid() {
      if (!voidReason.trim()) {
        feedback.error('Say why the payment is voided.');
        return;
      }
      voidPayment.mutate();
    },
  };
}

// PAY-03: the standard methods, and the ones the owner adds.
export function usePaymentMethodsViewModel() {
  const { payments } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const custom = useQuery({ queryKey: [...businessScope(business.id), 'payment-methods', 'custom'], queryFn: () => payments.customMethods(business.id) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...businessScope(business.id), 'payment-methods'] });
  const add = useMutation({
    mutationFn: () => payments.addMethod(business.id, name),
    onSuccess: async () => {
      setName('');
      await refresh();
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });
  const remove = useMutation({ mutationFn: (id: string) => payments.removeMethod(id), onSuccess: refresh, onError: (error) => feedback.error(errorMessage(error)) });
  return {
    loading: custom.isPending,
    canManage: can('business.manage'),
    standard: ['Cash', 'Mobile money', 'Bank transfer', 'Card', 'Cheque'],
    custom: custom.data ?? [],
    name,
    setName,
    adding: add.isPending,
    add() {
      if (!name.trim()) {
        feedback.error('Give the payment method a name.');
        return;
      }
      add.mutate();
    },
    remove: (id: string) => remove.mutate(id),
  };
}

// A sale's or expense's payments and balance, for its profile (SAL-04, SAL-05, PAY-10, PAY-11).
export function useRecordPayments(record: { saleId?: string; expenseId?: string }, currency: string) {
  const { payments } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const isSale = Boolean(record.saleId);
  const id = record.saleId ?? record.expenseId ?? '';
  const scope = businessScope(business.id);
  const balance = useQuery({
    queryKey: [...scope, 'balance', isSale ? 'sale' : 'expense', id],
    queryFn: () => (isSale ? payments.saleBalance(id) : payments.expenseBalance(id)),
    enabled: Boolean(id),
  });
  const list = useQuery({ queryKey: [...scope, 'payments', 'for', isSale ? 'sale' : 'expense', id], queryFn: () => payments.listFor(record), enabled: Boolean(id) });
  const money = (value: number) => toMoney(value, currency);
  const current = balance.data;
  const status = current ? paymentStatus(current) : null;
  return {
    balance: current
      ? {
          original: money(current.original),
          paid: money(current.paid),
          refunded: current.refunded > 0 ? money(current.refunded) : null,
          outstanding: money(current.outstanding),
          status,
          statusLabel: status ? PAYMENT_STATUS_LABELS[isSale ? 'sale' : 'expense'][status] : '',
          canPay: current.outstanding > 0,
          canRefund: current.paid - current.refunded > 0,
        }
      : null,
    payments: (list.data ?? []).map((p) => ({
      id: p.id,
      title: describePayment(p),
      detail: [p.occurredOn, p.method, p.reference].filter(Boolean).join(' · '),
      occurredOn: p.occurredOn,
      method: p.method,
      amount: money(p.amount),
      voided: p.status === 'voided',
    })),
    canRecord: can('records.create'),
    // Nothing, in this currency, as the website's Refunded tile shows it.
    zero: money(0),
  };
}
