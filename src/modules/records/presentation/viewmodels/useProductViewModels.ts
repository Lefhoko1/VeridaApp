import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { useAttachment } from '@/core/files/useAttachment';
import { formatMoney, formatQuantity, todayIso } from '@/core/format/format';
import { useForm } from '@/core/forms/useForm';
import { businessScope } from '@/core/query/queryClient';
import { useFeedback } from '@/design-system';
import { useActiveBusiness } from '@/modules/business';

import { needsRestock, STOCK_MOVEMENT_LABELS, STOCK_STATE_LABELS, STOCK_STATE_TONES, stockState, stockValue, type StockAdjustment } from '../../domain/inventory';
import type { Product, ProductInput } from '../../domain/models';
import { productFormSchema, stockAdjustSchema } from '../../domain/validation';
import { useRecordsDependencies } from '../di';
import { useFileLink } from './useReceipt';

export type StockFilter = 'all' | 'stocked' | 'restock';

export const STOCK_FILTER_OPTIONS: { value: StockFilter; label: string }[] = [
  { value: 'all', label: 'Everything' },
  { value: 'stocked', label: 'Stocked items' },
  { value: 'restock', label: 'Needs restocking' },
];

// "12 trays", or a dash for an item whose stock is not counted.
export const describeStock = (product: Pick<Product, 'trackStock' | 'stockOnHand' | 'unit'>) =>
  product.trackStock ? `${formatQuantity(product.stockOnHand)} ${product.unit}` : '—';

export function useProductListViewModel() {
  const { products, files } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  const list = useQuery({
    queryKey: [...businessScope(business.id), 'products', 'list', { search }],
    queryFn: () => products.list(business.id, search),
  });
  const imagePaths = (list.data ?? []).flatMap((product) => (product.imagePath ? [product.imagePath] : []));
  // A photo that cannot be linked just shows the item's icon instead.
  const imageLinks = useQuery({
    queryKey: [...businessScope(business.id), 'file-links', imagePaths],
    queryFn: () => files.linksFor(imagePaths).catch(() => ({}) as Record<string, string>),
    enabled: imagePaths.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  const all = list.data ?? [];
  const restock = needsRestock(all);
  const items = stockFilter === 'restock' ? restock : stockFilter === 'stocked' ? all.filter((product) => product.trackStock) : all;
  const stocked = all.filter((product) => product.trackStock && product.isActive);

  return {
    loading: list.isPending,
    error: list.error ? errorMessage(list.error) : null,
    retry: () => void list.refetch(),
    items,
    stockFilter,
    setStockFilter,
    // Shown only once something is stocked, so a business that sells services sees no stock at all.
    stock:
      stocked.length > 0
        ? { stockedCount: stocked.length, restockCount: restock.length, value: stockValue(stocked), restock: restock.slice(0, 5) }
        : null,
    stockOf: (product: Product) => ({ text: describeStock(product), state: stockState(product), label: STOCK_STATE_LABELS[stockState(product)], tone: STOCK_STATE_TONES[stockState(product)] }),
    imageFor: (product: Product) => (product.imagePath ? (imageLinks.data?.[product.imagePath] ?? null) : null),
    search,
    setSearch,
    canManage: can('products.manage'),
    money: (amount: number) => formatMoney(amount, business.currency),
  };
}

export function useProductFormViewModel({ productId, onDone }: { productId?: string; onDone: () => void }) {
  const { products, files } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const image = useAttachment({ store: files, businessId: business.id, folder: 'products' });
  const form = useForm(productFormSchema, { kind: 'product', name: '', category: '', description: '', unit: '', sellingPrice: '', trackStock: 'no', reorderLevel: '', costPrice: '' });
  const { reset } = form;

  const existing = useQuery({
    queryKey: [...businessScope(business.id), 'products', 'detail', productId],
    queryFn: () => products.get(productId ?? ''),
    enabled: Boolean(productId),
  });

  useEffect(() => {
    if (existing.data) reset(toFormValues(existing.data));
  }, [existing.data, reset]);

  const existingImage = useFileLink(existing.data?.imagePath);
  const { load } = image;
  useEffect(() => {
    if (existing.data) load(existing.data.imagePath, existingImage.url);
  }, [existing.data, existingImage.url, load]);

  const finish = async (message: string) => {
    await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
    feedback.success(message);
    onDone();
  };
  const report = { onError: (error: unknown) => feedback.error(errorMessage(error)) };

  const save = useMutation({
    mutationFn: (input: ProductInput) => (productId ? products.update(productId, input) : products.create(business.id, input)),
    onSuccess: () => {
      image.commit();
      return finish(productId ? 'Product updated.' : 'Product added.');
    },
    ...report,
  });

  return {
    isEditing: Boolean(productId),
    loading: Boolean(productId) && existing.isPending,
    loadError: existing.error ? errorMessage(existing.error) : null,
    form,
    canManage: can('products.manage'),
    busy: save.isPending,
    image,
    submit() {
      const input = form.validate();
      if (input) save.mutate({ ...input, imagePath: image.path });
    },
  };
}

export function useProductDetailViewModel({ productId, onRemoved }: { productId: string; onRemoved: () => void }) {
  const { products, files } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  const detail = useQuery({
    queryKey: [...businessScope(business.id), 'products', 'detail', productId],
    queryFn: () => products.get(productId),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: businessScope(business.id) });

  const toggleActive = useMutation({
    mutationFn: (isActive: boolean) => products.setActive(productId, isActive),
    onSuccess: async (_result, isActive) => {
      await refresh();
      feedback.success(isActive ? 'Product reactivated.' : 'Product deactivated.');
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: async () => {
      const imagePath = detail.data?.imagePath;
      await products.remove(productId);
      // The photo goes with the item. If that fails the item is still deleted.
      if (imagePath) await files.remove(imagePath).catch(() => undefined);
    },
    onSuccess: async () => {
      await refresh();
      feedback.success('Product deleted.');
      onRemoved();
    },
    onError: (error) => {
      setConfirmingRemove(false);
      feedback.error(errorMessage(error));
    },
  });

  const isActive = detail.data?.isActive ?? true;
  const image = useFileLink(detail.data?.imagePath);

  return {
    loading: detail.isPending,
    error: detail.error ? errorMessage(detail.error) : null,
    product: detail.data ?? null,
    image,
    isActive,
    money: (amount: number) => formatMoney(amount, business.currency),
    canManage: can('products.manage'),
    busy: toggleActive.isPending || remove.isPending,
    toggleActive: () => toggleActive.mutate(!isActive),
    confirmingRemove,
    askToRemove: () => setConfirmingRemove(true),
    cancelRemove: () => setConfirmingRemove(false),
    confirmRemove: () => remove.mutate(),
  };
}

function toFormValues(product: Product) {
  return {
    kind: product.kind as string,
    name: product.name,
    category: product.category ?? '',
    description: product.description ?? '',
    unit: product.unit,
    sellingPrice: String(product.sellingPrice),
    trackStock: product.trackStock ? 'yes' : 'no',
    reorderLevel: product.reorderLevel === null ? '' : String(product.reorderLevel),
    costPrice: product.costPrice === null ? '' : String(product.costPrice),
  };
}

// Products & Inventory: the level on hand and every change to it.
export function useStockHistory(product: Product | null) {
  const { products } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const tracked = Boolean(product?.trackStock);
  const history = useQuery({
    queryKey: [...businessScope(business.id), 'products', 'stock', product?.id],
    queryFn: () => products.movements(product?.id ?? ''),
    enabled: tracked,
  });
  if (!product || !tracked) return null;
  const state = stockState(product);
  return {
    onHand: describeStock(product),
    state: { label: STOCK_STATE_LABELS[state], tone: STOCK_STATE_TONES[state] },
    reorderLevel: product.reorderLevel === null ? null : `${formatQuantity(product.reorderLevel)} ${product.unit}`,
    value: product.costPrice === null ? null : formatMoney(Math.max(product.stockOnHand, 0) * product.costPrice, business.currency),
    loading: history.isPending,
    error: history.error ? errorMessage(history.error) : null,
    canAdjust: can('records.create'),
    movements: (history.data ?? []).map((movement) => ({
      id: movement.id,
      title: movement.reason ? `${STOCK_MOVEMENT_LABELS[movement.kind]} · ${movement.reason}` : STOCK_MOVEMENT_LABELS[movement.kind],
      occurredOn: movement.occurredOn,
      change: movement.quantityChange === 0 ? 'No change' : `${movement.quantityChange > 0 ? '+' : '−'}${formatQuantity(Math.abs(movement.quantityChange))}`,
      tone: (movement.quantityChange > 0 ? 'ok' : movement.quantityChange < 0 ? 'warn' : 'neutral') as 'ok' | 'warn' | 'neutral',
      after: `${formatQuantity(movement.quantityAfter)} ${product.unit} after`,
      saleId: movement.saleId,
      expenseId: movement.expenseId,
    })),
  };
}

// Stock added, taken out or counted by hand.
export function useStockAdjustViewModel({ productId, onDone }: { productId: string; onDone: () => void }) {
  const { products } = useRecordsDependencies();
  const { business, can } = useActiveBusiness();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const form = useForm(stockAdjustSchema, { mode: 'count', quantity: '', reason: '', occurredOn: todayIso() });
  const detail = useQuery({
    queryKey: [...businessScope(business.id), 'products', 'detail', productId],
    queryFn: () => products.get(productId),
  });
  const save = useMutation({
    mutationFn: (adjustment: StockAdjustment) => products.adjustStock(productId, adjustment),
    onSuccess: async (level) => {
      await queryClient.invalidateQueries({ queryKey: businessScope(business.id) });
      feedback.success(`Stock is now ${formatQuantity(level)} ${detail.data?.unit ?? ''}.`.replace(' .', '.'));
      onDone();
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });
  const product = detail.data ?? null;
  const mode = form.values.mode;
  const quantity = Number(form.values.quantity);
  const known = form.values.quantity.trim() !== '' && Number.isFinite(quantity);
  const after = !product || !known ? null : mode === 'count' ? quantity : mode === 'added' ? product.stockOnHand + quantity : product.stockOnHand - quantity;

  return {
    loading: detail.isPending,
    loadError: detail.error ? errorMessage(detail.error) : product && !product.trackStock ? 'This item does not keep count of stock. Turn it on by editing the item.' : null,
    product,
    onHand: product ? describeStock(product) : '',
    form,
    quantityLabel: mode === 'count' ? 'How many are there now?' : mode === 'added' ? 'How many to add?' : 'How many to take out?',
    reasonLabel: mode === 'count' ? 'Note (optional)' : 'Reason',
    preview: after === null || !product ? null : `${formatQuantity(after)} ${product.unit} after this`,
    goesNegative: after !== null && after < 0,
    canSave: can('records.create'),
    busy: save.isPending,
    submit() {
      const input = form.validate();
      if (input) save.mutate(input);
    },
  };
}
