import type { Product } from './models';

// Products & Inventory. Every change to the level on hand is a movement, so it can be explained.
export type StockMovementKind = 'sale' | 'purchase' | 'added' | 'removed' | 'count' | 'correction';

export const STOCK_MOVEMENT_LABELS: Record<StockMovementKind, string> = {
  sale: 'Sold',
  purchase: 'Bought in',
  added: 'Added',
  removed: 'Removed',
  count: 'Counted',
  correction: 'Correction',
};

export type StockMovement = {
  id: string;
  occurredOn: string;
  kind: StockMovementKind;
  quantityChange: number;
  quantityAfter: number;
  saleId: string | null;
  expenseId: string | null;
  reason: string | null;
  createdAt: string;
};

// What a person does by hand: add stock, take it out, or say what a count found.
export type StockAdjustMode = 'added' | 'removed' | 'count';

export type StockAdjustment = { mode: StockAdjustMode; quantity: number; reason: string | null; occurredOn: string };

export type StockState = 'untracked' | 'out' | 'low' | 'ok';

export function stockState(product: Pick<Product, 'trackStock' | 'stockOnHand' | 'reorderLevel'>): StockState {
  if (!product.trackStock) return 'untracked';
  if (product.stockOnHand <= 0) return 'out';
  if (product.reorderLevel !== null && product.stockOnHand <= product.reorderLevel) return 'low';
  return 'ok';
}

export const STOCK_STATE_LABELS: Record<StockState, string> = { untracked: 'Not tracked', out: 'Out of stock', low: 'Low stock', ok: 'In stock' };

export const STOCK_STATE_TONES: Record<StockState, 'ok' | 'warn' | 'danger' | 'neutral'> = { untracked: 'neutral', out: 'danger', low: 'warn', ok: 'ok' };

// Products that need buying soon, most urgent first.
export function needsRestock(products: Product[]): Product[] {
  return products
    .filter((product) => product.isActive && (stockState(product) === 'low' || stockState(product) === 'out'))
    .sort((a, b) => a.stockOnHand - b.stockOnHand || a.name.localeCompare(b.name));
}

// The value of stock on hand at cost, where a cost is known.
export function stockValue(products: Product[]): number {
  return products.reduce((sum, product) => (product.trackStock && product.costPrice !== null && product.stockOnHand > 0 ? sum + product.stockOnHand * product.costPrice : sum), 0);
}
