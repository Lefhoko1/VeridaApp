import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { formatDate, formatMoney } from '@/core/format/format';
import { useForm } from '@/core/forms/useForm';
import { businessScope } from '@/core/query/queryClient';
import { useFeedback } from '@/design-system';
import { useActiveBusiness } from '@/modules/business';

import type { Party, PartyInput, PartyKind, PartySummary } from '../../domain/payments';
import { partyFormSchema } from '../../domain/validation';
import { useRecordsDependencies } from '../di';

// Customers & Suppliers: one set of screens for both, with the words each needs.
export const PARTY_WORDS: Record<PartyKind, { one: string; One: string; many: string; activity: string; Activity: string; total: string; owed: string; last: string; add: string }> = {
  customer: { one: 'customer', One: 'Customer', many: 'Customers', activity: 'sales', Activity: 'Sales', total: 'Total sales', owed: 'They still owe', last: 'Last sale', add: 'Add customer' },
  supplier: { one: 'supplier', One: 'Supplier', many: 'Suppliers', activity: 'purchases', Activity: 'Purchases', total: 'Total bought', owed: 'You still owe', last: 'Last purchase', add: 'Add supplier' },
};

export type PartyFilter = 'active' | 'owing' | 'all';

export const PARTY_FILTER_OPTIONS: Record<PartyKind, { value: PartyFilter; label: string }[]> = {
  customer: [
    { value: 'active', label: 'Active' },
    { value: 'owing', label: 'Owe you money' },
    { value: 'all', label: 'All' },
  ],
  supplier: [
    { value: 'active', label: 'Active' },
    { value: 'owing', label: 'You owe them' },
    { value: 'all', label: 'All' },
  ],
};

const EMPTY_SUMMARY = (partyId: string): PartySummary => ({ partyId, count: 0, total: 0, outstanding: 0, lastOn: null });

function usePartyRepository(kind: PartyKind) {
  const { customers, suppliers } = useRecordsDependencies();
  return kind === 'customer' ? customers : suppliers;
}

const partyKey = (businessId: string, kind: PartyKind) => [...businessScope(businessId), kind === 'customer' ? 'customers' : 'suppliers'];

export function usePartyListViewModel(kind: PartyKind) {
  const repository = usePartyRepository(kind);
  const { business, can } = useActiveBusiness();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PartyFilter>('active');

  const list = useQuery({ queryKey: partyKey(business.id, kind), queryFn: () => repository.list(business.id) });
  const summaries = useQuery({ queryKey: [...partyKey(business.id, kind), 'summaries'], queryFn: () => repository.summaries(business.id) });
  const money = (amount: number) => formatMoney(amount, business.currency);

  const items = useMemo(() => {
    const byId = new Map((summaries.data ?? []).map((summary) => [summary.partyId, summary]));
    const term = search.trim().toLowerCase();
    return (list.data ?? [])
      .map((party) => ({ party, summary: byId.get(party.id) ?? EMPTY_SUMMARY(party.id) }))
      .filter(({ party, summary }) => (filter === 'active' ? party.isActive : filter === 'owing' ? summary.outstanding > 0 : true))
      .filter(({ party }) => !term || [party.name, party.phone, party.email, party.location].some((value) => value?.toLowerCase().includes(term)))
      .sort((a, b) => (filter === 'owing' ? b.summary.outstanding - a.summary.outstanding : 0) || a.party.name.localeCompare(b.party.name));
  }, [list.data, summaries.data, filter, search]);

  const owed = (summaries.data ?? []).reduce((sum, summary) => sum + summary.outstanding, 0);
  const words = PARTY_WORDS[kind];

  return {
    words,
    loading: list.isPending,
    error: list.error ? errorMessage(list.error) : null,
    retry: () => void list.refetch(),
    search,
    setSearch,
    filter,
    setFilter,
    filterOptions: PARTY_FILTER_OPTIONS[kind],
    totalCount: list.data?.length ?? 0,
    owed: owed > 0 ? money(owed) : null,
    items: items.map(({ party, summary }) => ({
      id: party.id,
      name: party.name,
      contact: [party.phone, party.location].filter(Boolean).join(' · ') || null,
      activity: summary.count === 0 ? `No ${words.activity} yet` : `${summary.count} ${summary.count === 1 ? words.activity.replace(/s$/, '') : words.activity} · ${money(summary.total)}`,
      total: money(summary.total),
      count: summary.count,
      lastOn: summary.lastOn ? formatDate(summary.lastOn) : '—',
      outstanding: summary.outstanding > 0 ? money(summary.outstanding) : null,
      isActive: party.isActive,
    })),
    canCreate: can('records.create'),
  };
}

export function usePartyDetailViewModel({ kind, partyId }: { kind: PartyKind; partyId: string }) {
  const repository = usePartyRepository(kind);
  const { sales, expenses } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const history = useQuery({
    queryKey: [...partyKey(business.id, kind), 'history', partyId],
    queryFn: async () =>
      kind === 'customer'
        ? (await sales.list(business.id, { customerId: partyId })).map((sale) => ({ id: sale.id, title: sale.itemName, occurredOn: sale.occurredOn, amount: sale.totalAmount, voided: sale.status === 'voided' }))
        : (await expenses.list(business.id, { supplierId: partyId })).map((expense) => ({ id: expense.id, title: expense.description, occurredOn: expense.occurredOn, amount: expense.amount, voided: expense.status === 'voided' })),
  });
  const detail = useQuery({ queryKey: [...partyKey(business.id, kind), 'detail', partyId], queryFn: () => repository.get(partyId) });
  const summaries = useQuery({ queryKey: [...partyKey(business.id, kind), 'summaries'], queryFn: () => repository.summaries(business.id) });
  const summary = summaries.data?.find((item) => item.partyId === partyId) ?? EMPTY_SUMMARY(partyId);
  const money = (amount: number) => formatMoney(amount, business.currency);

  const toggle = useMutation({
    mutationFn: (isActive: boolean) => repository.setActive(partyId, isActive),
    onSuccess: async (_result, isActive) => {
      await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
      feedback.success(isActive ? 'Moved back to active.' : 'Marked as no longer active. Their history stays.');
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });

  const party = detail.data ?? null;
  return {
    words: PARTY_WORDS[kind],
    loading: detail.isPending,
    error: detail.error ? errorMessage(detail.error) : null,
    party,
    figures: {
      count: String(summary.count),
      total: money(summary.total),
      outstanding: money(summary.outstanding),
      owes: summary.outstanding > 0,
      lastOn: summary.lastOn ? formatDate(summary.lastOn) : 'None yet',
    },
    history: {
      loading: history.isPending,
      error: history.error ? errorMessage(history.error) : null,
      items: (history.data ?? []).slice(0, 20).map((item) => ({ ...item, date: formatDate(item.occurredOn), amount: money(item.amount) })),
    },
    canEdit: can('records.edit'),
    canRecord: can('records.create'),
    busy: toggle.isPending,
    toggleActive: () => party && toggle.mutate(!party.isActive),
  };
}

const EMPTY_FORM = { name: '', phone: '', email: '', location: '', notes: '' };

const toFormValues = (party: Party) => ({
  name: party.name,
  phone: party.phone ?? '',
  email: party.email ?? '',
  location: party.location ?? '',
  notes: party.notes ?? '',
});

export function usePartyFormViewModel({ kind, partyId, onDone }: { kind: PartyKind; partyId?: string; onDone: (id: string) => void }) {
  const repository = usePartyRepository(kind);
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const form = useForm(partyFormSchema, EMPTY_FORM);
  const { reset } = form;
  const existing = useQuery({
    queryKey: [...partyKey(business.id, kind), 'detail', partyId],
    queryFn: () => repository.get(partyId ?? ''),
    enabled: Boolean(partyId),
  });
  useEffect(() => {
    if (existing.data) reset(toFormValues(existing.data));
  }, [existing.data, reset]);

  const save = useMutation({
    mutationFn: async (input: PartyInput) => {
      if (partyId) {
        await repository.update(partyId, input);
        return partyId;
      }
      return repository.create(business.id, input);
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
      feedback.success(partyId ? 'Changes saved.' : `${PARTY_WORDS[kind].One} added.`);
      onDone(id);
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });

  return {
    words: PARTY_WORDS[kind],
    isEditing: Boolean(partyId),
    loading: Boolean(partyId) && existing.isPending,
    loadError: existing.error ? errorMessage(existing.error) : null,
    form,
    canSave: can(partyId ? 'records.edit' : 'records.create'),
    busy: save.isPending,
    submit() {
      const input = form.validate();
      if (input) save.mutate(input);
    },
  };
}
