import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { formatDate, formatMoney } from '@/core/format/format';
import { useForm } from '@/core/forms/useForm';
import { businessScope } from '@/core/query/queryClient';
import { useFeedback } from '@/design-system';
import { useActiveBusiness } from '@/modules/business';

import {
  ASSET_KIND_ICONS,
  ASSET_KIND_LABELS,
  assetsValue,
  CONDITION_LABELS,
  describePay,
  EMPLOYMENT_LABELS,
  type Asset,
  type AssetInput,
  type Staff,
  type StaffInput,
} from '../../domain/models';
import { assetFormSchema, staffFormSchema } from '../../domain/validation';
import { useOperationsDependencies } from '../di';
import { useActivityTypes } from './useActivityViewModels';

const optionsOf = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

export const EMPLOYMENT_OPTIONS = optionsOf(EMPLOYMENT_LABELS);
export const ASSET_KIND_OPTIONS = optionsOf(ASSET_KIND_LABELS);
export const CONDITION_OPTIONS = optionsOf(CONDITION_LABELS);
export const STAFF_STATUS_OPTIONS = [
  { value: 'active', label: 'Works here' },
  { value: 'left', label: 'Has left' },
];
export const ASSET_STATUS_OPTIONS = [
  { value: 'in_use', label: 'In use' },
  { value: 'disposed', label: 'Sold or got rid of' },
];

const CONDITION_TONES: Record<Asset['condition'], 'ok' | 'warn' | 'danger' | 'neutral'> = { new: 'ok', good: 'ok', fair: 'neutral', poor: 'warn', out_of_service: 'danger' };

const staffKey = (businessId: string) => [...businessScope(businessId), 'staff'];
const assetKey = (businessId: string) => [...businessScope(businessId), 'assets'];

// ---------------------------------------------------------------------------------------------
// Staff

export function useStaffListViewModel() {
  const { staff } = useOperationsDependencies();
  const { business, can } = useActiveBusiness();
  const [showLeft, setShowLeft] = useState(false);
  const allowed = can('people.view');
  const list = useQuery({ queryKey: staffKey(business.id), queryFn: () => staff.list(business.id), enabled: allowed });
  const money = (amount: number) => formatMoney(amount, business.currency);
  const all = list.data ?? [];
  const active = all.filter((person) => person.status === 'active');
  // A monthly figure where every active person's pay is monthly; otherwise none, so nothing is guessed.
  const monthly = active.length > 0 && active.every((person) => person.payPeriod === 'month') ? active.reduce((sum, person) => sum + (person.payAmount ?? 0), 0) : null;

  return {
    allowed,
    loading: allowed && list.isPending,
    error: list.error ? errorMessage(list.error) : null,
    retry: () => void list.refetch(),
    activeCount: active.length,
    leftCount: all.length - active.length,
    monthlyPay: monthly === null ? null : money(monthly),
    showLeft,
    setShowLeft,
    items: (showLeft ? all : active).map((person) => ({
      id: person.id,
      name: person.fullName,
      role: [person.jobTitle, EMPLOYMENT_LABELS[person.employmentType]].filter(Boolean).join(' · '),
      pay: describePay(person, money),
      phone: person.phone,
      left: person.status === 'left',
    })),
    canCreate: can('people.manage'),
  };
}

export function useStaffDetailViewModel(staffId: string) {
  const { staff, assets } = useOperationsDependencies();
  const { business, can } = useActiveBusiness();
  const detail = useQuery({ queryKey: [...staffKey(business.id), 'detail', staffId], queryFn: () => staff.get(staffId) });
  const assetList = useQuery({ queryKey: assetKey(business.id), queryFn: () => assets.list(business.id) });
  const money = (amount: number) => formatMoney(amount, business.currency);
  const person = detail.data ?? null;
  return {
    loading: detail.isPending,
    error: detail.error ? errorMessage(detail.error) : null,
    person,
    employment: person ? EMPLOYMENT_LABELS[person.employmentType] : '',
    pay: person ? describePay(person, money) : null,
    startOn: person?.startOn ? formatDate(person.startOn) : null,
    endOn: person?.endOn ? formatDate(person.endOn) : null,
    // What this person looks after.
    keeps: (assetList.data ?? []).filter((asset) => asset.keeperId === staffId && asset.status === 'in_use').map((asset) => ({ id: asset.id, name: asset.name })),
    canEdit: can('people.manage'),
  };
}

const NEW_STAFF = { fullName: '', jobTitle: '', phone: '', employmentType: 'full_time', payAmount: '', payPeriod: '', startOn: '', endOn: '', status: 'active', notes: '' };

const staffValues = (person: Staff) => ({
  fullName: person.fullName,
  jobTitle: person.jobTitle ?? '',
  phone: person.phone ?? '',
  employmentType: person.employmentType as string,
  payAmount: person.payAmount === null ? '' : String(person.payAmount),
  payPeriod: person.payPeriod ?? '',
  startOn: person.startOn ?? '',
  endOn: person.endOn ?? '',
  status: person.status as string,
  notes: person.notes ?? '',
});

export function useStaffFormViewModel({ staffId, onDone }: { staffId?: string; onDone: (id: string) => void }) {
  const { staff } = useOperationsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const form = useForm(staffFormSchema, NEW_STAFF);
  const { reset } = form;
  const existing = useQuery({ queryKey: [...staffKey(business.id), 'detail', staffId], queryFn: () => staff.get(staffId ?? ''), enabled: Boolean(staffId) });
  useEffect(() => {
    if (existing.data) reset(staffValues(existing.data));
  }, [existing.data, reset]);

  const save = useMutation({
    mutationFn: async (input: StaffInput) => {
      if (!staffId) return staff.create(business.id, input);
      await staff.update(staffId, input);
      return staffId;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
      feedback.success(staffId ? 'Changes saved.' : 'Staff member added.');
      onDone(id);
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });

  return {
    isEditing: Boolean(staffId),
    loading: Boolean(staffId) && existing.isPending,
    loadError: existing.error ? errorMessage(existing.error) : null,
    form,
    canSave: can('people.manage'),
    busy: save.isPending,
    submit() {
      const input = form.validate();
      if (input) save.mutate(input);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Assets

export function useAssetListViewModel() {
  const { assets } = useOperationsDependencies();
  const { business, can } = useActiveBusiness();
  const [showDisposed, setShowDisposed] = useState(false);
  const list = useQuery({ queryKey: assetKey(business.id), queryFn: () => assets.list(business.id) });
  const money = (amount: number) => formatMoney(amount, business.currency);
  const all = useMemo(() => list.data ?? [], [list.data]);
  const inUse = all.filter((asset) => asset.status === 'in_use');
  const needsAttention = inUse.filter((asset) => asset.condition === 'poor' || asset.condition === 'out_of_service').length;

  return {
    loading: list.isPending,
    error: list.error ? errorMessage(list.error) : null,
    retry: () => void list.refetch(),
    inUseCount: inUse.length,
    disposedCount: all.length - inUse.length,
    value: money(assetsValue(all)),
    needsAttention,
    showDisposed,
    setShowDisposed,
    items: (showDisposed ? all : inUse).map((asset) => ({
      id: asset.id,
      name: asset.name,
      icon: ASSET_KIND_ICONS[asset.kind],
      kind: ASSET_KIND_LABELS[asset.kind],
      detail: [ASSET_KIND_LABELS[asset.kind], asset.location].filter(Boolean).join(' · '),
      value: asset.currentValue ?? asset.purchaseValue,
      valueText: asset.currentValue !== null ? money(asset.currentValue) : asset.purchaseValue !== null ? money(asset.purchaseValue) : '—',
      condition: asset.status === 'disposed' ? { label: 'Disposed', tone: 'neutral' as const } : { label: CONDITION_LABELS[asset.condition], tone: CONDITION_TONES[asset.condition] },
    })),
    canCreate: can('assets.manage'),
  };
}

export function useAssetDetailViewModel(assetId: string) {
  const { assets, staff } = useOperationsDependencies();
  const { business, can } = useActiveBusiness();
  const detail = useQuery({ queryKey: [...assetKey(business.id), 'detail', assetId], queryFn: () => assets.get(assetId) });
  const keeperId = detail.data?.keeperId ?? null;
  const keeper = useQuery({
    queryKey: [...staffKey(business.id), 'detail', keeperId],
    queryFn: () => staff.get(keeperId ?? ''),
    enabled: Boolean(keeperId) && can('people.view'),
  });
  const money = (amount: number | null) => (amount === null ? null : formatMoney(amount, business.currency));
  const asset = detail.data ?? null;
  return {
    loading: detail.isPending,
    error: detail.error ? errorMessage(detail.error) : null,
    asset,
    icon: asset ? ASSET_KIND_ICONS[asset.kind] : 'package-variant-closed',
    kind: asset ? ASSET_KIND_LABELS[asset.kind] : '',
    condition: asset ? (asset.status === 'disposed' ? { label: 'Disposed', tone: 'neutral' as const } : { label: CONDITION_LABELS[asset.condition], tone: CONDITION_TONES[asset.condition] }) : null,
    purchaseValue: money(asset?.purchaseValue ?? null),
    currentValue: money(asset?.currentValue ?? null),
    acquiredOn: asset?.acquiredOn ? formatDate(asset.acquiredOn) : null,
    disposedOn: asset?.disposedOn ? formatDate(asset.disposedOn) : null,
    keeper: keeper.data ? { id: keeper.data.id, name: keeper.data.fullName } : null,
    canEdit: can('assets.manage'),
  };
}

const NEW_ASSET = { name: '', kind: 'equipment', acquiredOn: '', purchaseValue: '', currentValue: '', condition: 'good', location: '', keeperId: '', status: 'in_use', disposedOn: '', notes: '' };

const assetValues = (asset: Asset) => ({
  name: asset.name,
  kind: asset.kind as string,
  acquiredOn: asset.acquiredOn ?? '',
  purchaseValue: asset.purchaseValue === null ? '' : String(asset.purchaseValue),
  currentValue: asset.currentValue === null ? '' : String(asset.currentValue),
  condition: asset.condition as string,
  location: asset.location ?? '',
  keeperId: asset.keeperId ?? '',
  status: asset.status as string,
  disposedOn: asset.disposedOn ?? '',
  notes: asset.notes ?? '',
});

export function useAssetFormViewModel({ assetId, onDone }: { assetId?: string; onDone: (id: string) => void }) {
  const { assets, staff } = useOperationsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const form = useForm(assetFormSchema, NEW_ASSET);
  const { reset } = form;
  const existing = useQuery({ queryKey: [...assetKey(business.id), 'detail', assetId], queryFn: () => assets.get(assetId ?? ''), enabled: Boolean(assetId) });
  const people = useQuery({ queryKey: staffKey(business.id), queryFn: () => staff.list(business.id), enabled: can('people.view') });
  useEffect(() => {
    if (existing.data) reset(assetValues(existing.data));
  }, [existing.data, reset]);

  const save = useMutation({
    mutationFn: async (input: AssetInput) => {
      if (!assetId) return assets.create(business.id, input);
      await assets.update(assetId, input);
      return assetId;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
      feedback.success(assetId ? 'Changes saved.' : 'Asset added.');
      onDone(id);
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });

  const keeperId = form.values.keeperId;
  const keepers = (people.data ?? []).filter((person) => person.status === 'active' || person.id === keeperId);

  return {
    isEditing: Boolean(assetId),
    loading: Boolean(assetId) && existing.isPending,
    loadError: existing.error ? errorMessage(existing.error) : null,
    form,
    // Only offered once there are staff to choose from.
    keeperOptions: keepers.length > 0 ? [{ value: '', label: 'No one in particular' }, ...keepers.map((person) => ({ value: person.id, label: person.fullName }))] : null,
    canSave: can('assets.manage'),
    busy: save.isPending,
    submit() {
      const input = form.validate();
      if (input) save.mutate(input);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The People & Business Resources area: staff, assets and, where the business keeps them, flocks.

export type ResourceKind = 'staff' | 'assets' | 'flocks';

export function useResourceKinds() {
  const { flocks } = useOperationsDependencies();
  const { business, can } = useActiveBusiness();
  const types = useActivityTypes();
  const flockList = useQuery({ queryKey: [...businessScope(business.id), 'flocks'], queryFn: () => flocks.list(business.id) });
  // Flocks are one kind of resource, offered where the business's activities use them or some exist.
  const usesFlocks = (types.data ?? []).some((type) => type.usesFlock) || (flockList.data?.length ?? 0) > 0;
  const options: { value: ResourceKind; label: string }[] = [
    ...(can('people.view') ? [{ value: 'staff' as const, label: 'Staff' }] : []),
    { value: 'assets', label: 'Assets' },
    ...(usesFlocks ? [{ value: 'flocks' as const, label: 'Flocks' }] : []),
  ];
  return options;
}
