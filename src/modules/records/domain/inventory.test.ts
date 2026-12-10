import { needsRestock, stockState, stockValue } from './inventory';
import type { Product } from './models';
import { partyFormSchema, productFormSchema, stockAdjustSchema } from './validation';

const product = (overrides: Partial<Product>): Product => ({
  id: 'p',
  kind: 'product',
  name: 'Tray',
  category: null,
  description: null,
  unit: 'tray',
  sellingPrice: 50,
  isActive: true,
  imagePath: null,
  trackStock: true,
  stockOnHand: 10,
  reorderLevel: 5,
  costPrice: 30,
  ...overrides,
});

describe('stock levels (Products & Inventory)', () => {
  it('says whether an item is in stock, low, out or not counted', () => {
    expect(stockState(product({ trackStock: false }))).toBe('untracked');
    expect(stockState(product({ stockOnHand: 0 }))).toBe('out');
    expect(stockState(product({ stockOnHand: -2 }))).toBe('out');
    expect(stockState(product({ stockOnHand: 5 }))).toBe('low');
    expect(stockState(product({ stockOnHand: 6 }))).toBe('ok');
    expect(stockState(product({ stockOnHand: 1, reorderLevel: null }))).toBe('ok');
  });

  it('lists what needs restocking, most urgent first, leaving out inactive items', () => {
    const items = [
      product({ id: 'a', name: 'Eggs', stockOnHand: 4 }),
      product({ id: 'b', name: 'Feed', stockOnHand: 0 }),
      product({ id: 'c', name: 'Old', stockOnHand: 0, isActive: false }),
      product({ id: 'd', name: 'Plenty', stockOnHand: 50 }),
      product({ id: 'e', name: 'Service', trackStock: false, stockOnHand: 0 }),
    ];
    expect(needsRestock(items).map((item) => item.id)).toEqual(['b', 'a']);
  });

  it('values stock at cost where a cost is known', () => {
    expect(stockValue([product({ stockOnHand: 10, costPrice: 30 }), product({ costPrice: null }), product({ stockOnHand: -3 }), product({ trackStock: false })])).toBe(300);
  });
});

describe('product form stock settings', () => {
  const base = { kind: 'product', name: 'Tray', category: '', description: '', unit: 'tray', sellingPrice: '50' };

  it('keeps a warning level only when stock is counted', () => {
    expect(productFormSchema.parse({ ...base, trackStock: 'yes', reorderLevel: '5', costPrice: '30' })).toMatchObject({ trackStock: true, reorderLevel: 5, costPrice: 30 });
    expect(productFormSchema.parse({ ...base, trackStock: 'no', reorderLevel: '5', costPrice: '' })).toMatchObject({ trackStock: false, reorderLevel: null, costPrice: null });
  });

  it('never counts stock for a service', () => {
    expect(productFormSchema.parse({ ...base, kind: 'service', trackStock: 'yes', reorderLevel: '', costPrice: '' }).trackStock).toBe(false);
  });

  it('works without the stock fields, as older callers send', () => {
    expect(productFormSchema.parse(base)).toMatchObject({ trackStock: false, reorderLevel: null, costPrice: null });
  });
});

describe('stock adjustments', () => {
  const base = { occurredOn: '2026-12-10', reason: '' };

  it('accepts a count of zero with no reason', () => {
    expect(stockAdjustSchema.safeParse({ ...base, mode: 'count', quantity: '0' }).success).toBe(true);
  });

  it('asks why stock was added or taken out, and for more than nothing', () => {
    const noReason = stockAdjustSchema.safeParse({ ...base, mode: 'removed', quantity: '3' });
    expect(noReason.success).toBe(false);
    expect(noReason.error?.issues[0]?.path).toEqual(['reason']);
    expect(stockAdjustSchema.safeParse({ ...base, mode: 'added', quantity: '0', reason: 'Gift' }).success).toBe(false);
    expect(stockAdjustSchema.safeParse({ ...base, mode: 'added', quantity: '3', reason: 'Gift' }).success).toBe(true);
  });
});

describe('customer and supplier details', () => {
  const base = { name: 'Mma Kgosi', phone: '', email: '', location: '', notes: '' };

  it('takes optional contact details and checks an email', () => {
    expect(partyFormSchema.parse(base)).toEqual({ name: 'Mma Kgosi', phone: null, email: null, location: null, notes: null });
    expect(partyFormSchema.safeParse({ ...base, email: 'not-an-email' }).success).toBe(false);
    expect(partyFormSchema.parse({ ...base, email: ' kgosi@example.com ' }).email).toBe('kgosi@example.com');
  });
});
