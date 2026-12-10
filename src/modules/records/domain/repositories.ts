import type { CategoryKind, CategoryOption, Expense, ExpenseInput, Product, ProductInput, RecordFilter, Sale, SaleInput } from './models';
import type { StockAdjustment, StockMovement } from './inventory';
import type { Balance, Party, PartyInput, PartySummary, Payment, PaymentFilter, PaymentInput } from './payments';

export interface SalesRepository {
  list(businessId: string, filter: RecordFilter): Promise<Sale[]>;
  get(id: string): Promise<Sale>;
  // Returns the sale's id. With a client id, sending it again returns the one already made.
  create(businessId: string, input: SaleInput): Promise<string>;
  // All rows are saved or none are.
  createMany(businessId: string, inputs: SaleInput[]): Promise<void>;
  update(id: string, input: SaleInput): Promise<void>;
  void(id: string, reason: string): Promise<void>;
}

export interface ExpenseRepository {
  list(businessId: string, filter: RecordFilter): Promise<Expense[]>;
  get(id: string): Promise<Expense>;
  create(businessId: string, input: ExpenseInput): Promise<string>;
  // All rows are saved or none are.
  createMany(businessId: string, inputs: ExpenseInput[]): Promise<void>;
  update(id: string, input: ExpenseInput): Promise<void>;
  void(id: string, reason: string): Promise<void>;
}

export interface ProductRepository {
  list(businessId: string, search?: string): Promise<Product[]>;
  get(id: string): Promise<Product>;
  create(businessId: string, input: ProductInput): Promise<void>;
  update(id: string, input: ProductInput): Promise<void>;
  setActive(id: string, isActive: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  // Products & Inventory. Returns the level on hand afterwards.
  adjustStock(productId: string, adjustment: StockAdjustment): Promise<number>;
  movements(productId: string): Promise<StockMovement[]>;
}

export interface CategoryRepository {
  list(businessId: string, kind: CategoryKind): Promise<string[]>;
  listOptions(businessId: string, kind: CategoryKind): Promise<CategoryOption[]>;
  add(businessId: string, kind: CategoryKind, name: string): Promise<void>;
}

// SAL-02, EXP-03: the same shape for customers and suppliers.
export interface PartyRepository {
  list(businessId: string): Promise<Party[]>;
  // Returns the id; an existing one with the same name is reused.
  findOrCreate(businessId: string, name: string): Promise<string>;
  // Customers & Suppliers.
  get(id: string): Promise<Party>;
  create(businessId: string, input: PartyInput): Promise<string>;
  update(id: string, input: PartyInput): Promise<void>;
  setActive(id: string, isActive: boolean): Promise<void>;
  summaries(businessId: string): Promise<PartySummary[]>;
}

// Sections 6 and 7. Payments are only ever added or voided, never edited.
export interface PaymentRepository {
  list(businessId: string, filter: PaymentFilter): Promise<Payment[]>;
  listFor(record: { saleId?: string; expenseId?: string }): Promise<Payment[]>;
  get(id: string): Promise<Payment>;
  create(businessId: string, input: PaymentInput): Promise<string>;
  void(id: string, reason: string): Promise<void>;
  saleBalance(saleId: string): Promise<Balance>;
  expenseBalance(expenseId: string): Promise<Balance>;
  saleBalances(saleIds: string[]): Promise<Map<string, Balance>>;
  expenseBalances(expenseIds: string[]): Promise<Map<string, Balance>>;
  // PAY-03: the standard methods, then the business's own.
  methods(businessId: string): Promise<string[]>;
  customMethods(businessId: string): Promise<{ id: string; name: string }[]>;
  addMethod(businessId: string, name: string): Promise<void>;
  removeMethod(id: string): Promise<void>;
}
