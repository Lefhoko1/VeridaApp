export type RecordStatus = 'recorded' | 'voided';
export type ExpenseCertainty = 'recorded' | 'estimated' | 'incomplete';
export type CategoryKind = 'sale' | 'expense';

// A category a record can take, with the universal category it is reported under
// (Business Taxonomy sections 3 and 4). A typed category has no group yet.
export type CategoryOption = { name: string; groupCode: string | null; groupName: string | null };

// The group is shown only when it adds something, so Feed reads "Feed · Stock and materials".
export const categoryOptionLabel = (option: CategoryOption): string =>
  option.groupName && option.groupName.toLowerCase() !== option.name.toLowerCase() ? `${option.name} · ${option.groupName}` : option.name;

export const toCategorySelectOptions = (options: CategoryOption[] | undefined) =>
  (options ?? []).map((option) => ({ value: option.name, label: categoryOptionLabel(option) }));

export type Sale = {
  id: string;
  occurredOn: string;
  productId: string | null;
  itemName: string;
  category: string;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  totalAmount: number;
  notes: string | null;
  status: RecordStatus;
  voidReason: string | null;
  // Where the receipts or other evidence are stored, if any were attached.
  receiptPaths: string[];
  // SAL-02: optional.
  customerId: string | null;
  // FIN-07: the currency it was recorded in.
  currency: string;
  createdAt: string;
};

export type SaleInput = {
  occurredOn: string;
  productId: string | null;
  itemName: string;
  category: string;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  notes: string | null;
  // Left out by imports, which never carry a receipt.
  receiptPaths?: string[];
  customerId?: string | null;
  // Section 11: the same form sent twice makes one sale.
  clientId?: string;
};

export type Expense = {
  id: string;
  occurredOn: string;
  category: string;
  description: string;
  amount: number;
  quantity: number | null;
  unit: string | null;
  certainty: ExpenseCertainty;
  notes: string | null;
  status: RecordStatus;
  voidReason: string | null;
  receiptPaths: string[];
  // EXP-03: optional.
  supplierId: string | null;
  // A purchase of stock for one product, which brings its quantity in.
  productId: string | null;
  currency: string;
  createdAt: string;
};

export type ExpenseInput = {
  occurredOn: string;
  category: string;
  description: string;
  amount: number;
  quantity: number | null;
  unit: string | null;
  certainty: ExpenseCertainty;
  notes: string | null;
  receiptPaths?: string[];
  supplierId?: string | null;
  productId?: string | null;
  clientId?: string;
};

// EXP-01: what the amount-certainty choice means, shown in lists in place of a bare code.
export const CERTAINTY_LABELS: Record<ExpenseCertainty, string> = {
  recorded: 'Exact',
  estimated: 'Estimated',
  incomplete: 'Incomplete',
};

export type ProductKind = 'product' | 'service';

export type Product = {
  id: string;
  kind: ProductKind;
  name: string;
  category: string | null;
  description: string | null;
  unit: string;
  sellingPrice: number;
  isActive: boolean;
  imagePath: string | null;
  // Products & Inventory: the database keeps the level; sales take out and purchases bring in.
  trackStock: boolean;
  stockOnHand: number;
  reorderLevel: number | null;
  costPrice: number | null;
};

export type ProductInput = {
  kind: ProductKind;
  name: string;
  category: string | null;
  description: string | null;
  unit: string;
  sellingPrice: number;
  imagePath?: string | null;
  // Left out by imports, which leave stock settings alone.
  trackStock?: boolean;
  reorderLevel?: number | null;
  costPrice?: number | null;
};

export type RecordFilter = {
  search?: string;
  categories?: string[];
  from?: string;
  to?: string;
  // Customers & Suppliers: one party's sales or purchases.
  customerId?: string;
  supplierId?: string;
};

// FR-C21. Display preview only: the database generates the stored total.
export function saleTotal(quantity: number, unitPrice: number): number {
  return Math.round((quantity * unitPrice + Number.EPSILON) * 100) / 100;
}
