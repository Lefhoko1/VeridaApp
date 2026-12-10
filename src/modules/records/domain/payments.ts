// Records Module Developer Change Request v1.0, sections 6 to 8: payments kept apart from sales
// and expenses. A sale is what was sold and an expense a cost incurred; a payment is money that
// actually moved. Balances are worked out by the database from those transactions; this file
// only names and describes them.

export type PaymentKind = 'payment' | 'refund';
export type Direction = 'in' | 'out';

// PAY-05, FIN-05: what a standalone transaction is, so a loan is never counted as sales.
export type Classification =
  | 'loan'
  | 'owner_contribution'
  | 'grant'
  | 'other_income'
  | 'loan_repayment'
  | 'owner_drawing'
  | 'asset_purchase'
  | 'tax'
  | 'other_payment';

export const CLASSIFICATION_LABELS: Record<Classification, string> = {
  loan: 'Loan received',
  owner_contribution: 'Money the owner put in',
  grant: 'Grant or donation',
  other_income: 'Other money received',
  loan_repayment: 'Loan repayment',
  owner_drawing: 'Money the owner took out',
  asset_purchase: 'Equipment or other asset',
  tax: 'Tax or licence',
  other_payment: 'Other money paid',
};

export const MONEY_IN: Classification[] = ['loan', 'owner_contribution', 'grant', 'other_income'];
export const MONEY_OUT: Classification[] = ['loan_repayment', 'owner_drawing', 'asset_purchase', 'tax', 'other_payment'];
export const directionOf = (classification: Classification): Direction => (MONEY_IN.includes(classification) ? 'in' : 'out');

export type Payment = {
  id: string;
  kind: PaymentKind;
  direction: Direction;
  saleId: string | null;
  expenseId: string | null;
  refundOf: string | null;
  classification: Classification | null;
  occurredOn: string;
  amount: number;
  currency: string;
  method: string;
  reference: string | null;
  notes: string | null;
  receiptPaths: string[];
  status: 'recorded' | 'voided';
  voidReason: string | null;
  createdAt: string;
};

export type PaymentInput = {
  kind: PaymentKind;
  saleId: string | null;
  expenseId: string | null;
  refundOf: string | null;
  classification: Classification | null;
  occurredOn: string;
  amount: number;
  method: string;
  reference: string | null;
  notes: string | null;
  receiptPaths: string[];
  // Section 11: the same submission sent twice makes one payment.
  clientId: string;
};

export type PaymentFilter = { direction?: Direction; from?: string; to?: string; search?: string };

// PAY-06: a record's original amount and what has happened against it, from the database.
export type Balance = { original: number; paid: number; refunded: number; outstanding: number; currency: string };

export type PaymentStatus = 'unpaid' | 'partly_paid' | 'paid';

// SAL-05: derived from the allocations, never stored or typed in.
export function paymentStatus(balance: Pick<Balance, 'paid' | 'outstanding'>): PaymentStatus {
  if (balance.outstanding <= 0) return 'paid';
  return balance.paid > 0 ? 'partly_paid' : 'unpaid';
}

export const PAYMENT_STATUS_LABELS: Record<'sale' | 'expense', Record<PaymentStatus, string>> = {
  sale: { unpaid: 'Not paid yet', partly_paid: 'Partly paid', paid: 'Paid' },
  expense: { unpaid: 'Not paid yet', partly_paid: 'Partly paid', paid: 'Paid' },
};

// Section 7: what a payment would leave, shown before saving. Calculation is done by the database
// on save; this only previews it from the balance the database gave.
export function projectBalance(balance: Balance, kind: PaymentKind, amount: number) {
  const valid = Number.isFinite(amount) && amount > 0;
  if (kind === 'payment') {
    const paid = balance.paid + (valid ? amount : 0);
    return { paid, outstanding: Math.max(balance.original - paid, 0), exceeds: valid && amount > balance.outstanding + 1e-9 };
  }
  const refundable = balance.paid - balance.refunded;
  return { paid: balance.paid, outstanding: balance.outstanding, refunded: balance.refunded + (valid ? amount : 0), exceeds: valid && amount > refundable + 1e-9 };
}

// What a transaction is, in a few words, for lists.
export function describePayment(payment: Pick<Payment, 'kind' | 'direction' | 'saleId' | 'expenseId' | 'classification'>): string {
  if (payment.kind === 'refund') return payment.saleId ? 'Refund to a customer' : 'Refund from a supplier';
  if (payment.saleId) return 'Received for a sale';
  if (payment.expenseId) return 'Paid for an expense';
  return payment.classification ? CLASSIFICATION_LABELS[payment.classification] : payment.direction === 'in' ? 'Money received' : 'Money paid';
}

// ---------------------------------------------------------------------------------------------
// SAL-02, EXP-03: customers and suppliers.

export type PartyKind = 'customer' | 'supplier';

export type Party = { id: string; name: string; phone: string | null; email: string | null; location: string | null; notes: string | null; isActive: boolean };

export type PartyInput = { name: string; phone: string | null; email: string | null; location: string | null; notes: string | null };

// Customers & Suppliers: what the business has done with each. For a customer it is sales; for a
// supplier, purchases. Outstanding is what is still owed on them.
export type PartySummary = { partyId: string; count: number; total: number; outstanding: number; lastOn: string | null };

// ---------------------------------------------------------------------------------------------
// REC-01 to REC-07: one list of every record, each with the columns its type needs.

export type RecordType = 'sale' | 'expense' | 'activity';

export const RECORD_TYPE_LABELS: Record<RecordType, string> = { sale: 'Sale', expense: 'Expense', activity: 'Activity' };

export type FeedItem =
  | { type: 'sale'; id: string; occurredOn: string; title: string; category: string; amount: number; currency: string; voided: boolean; paymentStatus: PaymentStatus | null; balance?: Balance; createdAt?: string }
  | { type: 'expense'; id: string; occurredOn: string; title: string; category: string; amount: number; currency: string; voided: boolean; paymentStatus: PaymentStatus | null; balance?: Balance; createdAt?: string }
  // REC-07: an activity has a quantity and a status, never money.
  | { type: 'activity'; id: string; occurredOn: string; title: string; category: string; quantity: number | null; unit: string | null; status: string; voided: boolean; createdAt?: string };

// Activities come from the operations module, through src/composition.
export type ActivityFeedItem = { id: string; occurredOn: string; name: string; groupName: string; quantity: number | null; unit: string | null; status: string; statusLabel: string; voided: boolean };
export type ActivityFeedSource = (businessId: string, filter: { from?: string; search?: string }) => Promise<ActivityFeedItem[]>;

// Newest first; on the same day, the order they came in.
export function mergeFeed(items: FeedItem[]): FeedItem[] {
  return items.slice().sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}
