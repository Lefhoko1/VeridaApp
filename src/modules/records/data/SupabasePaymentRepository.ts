import { z } from 'zod';

import type { SupabaseClient } from '@/core/supabase/client';
import { assertSuccess, numeric, parseRow, parseRows } from '@/core/supabase/response';

import type { Balance, Party, PartyInput, PartySummary, Payment, PaymentFilter, PaymentInput } from '../domain/payments';
import type { PartyRepository, PaymentRepository } from '../domain/repositories';
import { escapeForSearch, LIST_LIMIT } from './query';

const CLASSIFICATIONS = ['loan', 'owner_contribution', 'grant', 'other_income', 'loan_repayment', 'owner_drawing', 'asset_purchase', 'tax', 'other_payment'] as const;

const COLUMNS =
  'id, kind, direction, sale_id, expense_id, refund_of, classification, occurred_on, amount, currency, method, reference, notes, receipt_paths, status, void_reason, created_at';

const paymentSchema = z
  .object({
    id: z.string(),
    kind: z.enum(['payment', 'refund']),
    direction: z.enum(['in', 'out']),
    sale_id: z.string().nullable(),
    expense_id: z.string().nullable(),
    refund_of: z.string().nullable(),
    classification: z.enum(CLASSIFICATIONS).nullable(),
    occurred_on: z.string(),
    amount: numeric,
    currency: z.string(),
    method: z.string(),
    reference: z.string().nullable(),
    notes: z.string().nullable(),
    receipt_paths: z.array(z.string()).default([]),
    status: z.enum(['recorded', 'voided']),
    void_reason: z.string().nullable(),
    created_at: z.string(),
  })
  .transform(
    (row): Payment => ({
      id: row.id,
      kind: row.kind,
      direction: row.direction,
      saleId: row.sale_id,
      expenseId: row.expense_id,
      refundOf: row.refund_of,
      classification: row.classification,
      occurredOn: row.occurred_on,
      amount: row.amount,
      currency: row.currency,
      method: row.method,
      reference: row.reference,
      notes: row.notes,
      receiptPaths: row.receipt_paths,
      status: row.status,
      voidReason: row.void_reason,
      createdAt: row.created_at,
    }),
  );

const balanceFields = { original_amount: numeric, currency: z.string(), paid: numeric, refunded: numeric, outstanding: numeric };
const toBalance = (row: { original_amount: number; currency: string; paid: number; refunded: number; outstanding: number }): Balance => ({
  original: row.original_amount,
  currency: row.currency,
  paid: row.paid,
  refunded: row.refunded,
  outstanding: row.outstanding,
});
const saleBalanceSchema = z.object({ sale_id: z.string(), ...balanceFields });
const expenseBalanceSchema = z.object({ expense_id: z.string(), ...balanceFields });

const idSchema = z.object({ id: z.string() });

// Row-level security limits payments to members who may see records. Every rule on amounts is
// checked by the database, inside the transaction (PAY-02, PAY-07).
export class SupabasePaymentRepository implements PaymentRepository {
  constructor(private readonly client: SupabaseClient) {}

  private get db() {
    return this.client.schema('records');
  }

  async list(businessId: string, filter: PaymentFilter): Promise<Payment[]> {
    let query = this.db.from('payments').select(COLUMNS).eq('business_id', businessId);
    if (filter.direction) query = query.eq('direction', filter.direction);
    if (filter.from) query = query.gte('occurred_on', filter.from);
    if (filter.to) query = query.lte('occurred_on', filter.to);
    if (filter.search) {
      const term = escapeForSearch(filter.search);
      query = query.or(`reference.ilike.%${term}%,notes.ilike.%${term}%,method.ilike.%${term}%`);
    }
    return parseRows(paymentSchema, await query.order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).limit(LIST_LIMIT));
  }

  async listFor(record: { saleId?: string; expenseId?: string }): Promise<Payment[]> {
    let query = this.db.from('payments').select(COLUMNS);
    query = record.saleId ? query.eq('sale_id', record.saleId) : query.eq('expense_id', record.expenseId ?? '');
    return parseRows(paymentSchema, await query.order('occurred_on').order('created_at'));
  }

  async get(id: string): Promise<Payment> {
    return parseRow(paymentSchema, await this.db.from('payments').select(COLUMNS).eq('id', id).single());
  }

  async create(businessId: string, input: PaymentInput): Promise<string> {
    const response = await this.db
      .from('payments')
      .insert({
        business_id: businessId,
        kind: input.kind,
        sale_id: input.saleId,
        expense_id: input.expenseId,
        refund_of: input.refundOf,
        classification: input.saleId || input.expenseId ? null : input.classification,
        occurred_on: input.occurredOn,
        amount: input.amount,
        method: input.method,
        reference: input.reference,
        notes: input.notes,
        receipt_paths: input.receiptPaths,
        client_id: input.clientId,
      })
      .select('id')
      .single();
    // Section 7: a payment submitted twice is recorded once.
    if (response.error?.code === '23505') {
      return parseRow(idSchema, await this.db.from('payments').select('id').eq('client_id', input.clientId).single()).id;
    }
    return parseRow(idSchema, response).id;
  }

  async void(id: string, reason: string): Promise<void> {
    assertSuccess(await this.db.rpc('void_payment', { p_id: id, p_reason: reason }));
  }

  async saleBalance(saleId: string): Promise<Balance> {
    return toBalance(parseRow(saleBalanceSchema, await this.db.from('sale_balances').select('*').eq('sale_id', saleId).single()));
  }

  async expenseBalance(expenseId: string): Promise<Balance> {
    return toBalance(parseRow(expenseBalanceSchema, await this.db.from('expense_balances').select('*').eq('expense_id', expenseId).single()));
  }

  async saleBalances(saleIds: string[]): Promise<Map<string, Balance>> {
    if (saleIds.length === 0) return new Map();
    const rows = parseRows(saleBalanceSchema, await this.db.from('sale_balances').select('*').in('sale_id', saleIds));
    return new Map(rows.map((row) => [row.sale_id, toBalance(row)]));
  }

  async expenseBalances(expenseIds: string[]): Promise<Map<string, Balance>> {
    if (expenseIds.length === 0) return new Map();
    const rows = parseRows(expenseBalanceSchema, await this.db.from('expense_balances').select('*').in('expense_id', expenseIds));
    return new Map(rows.map((row) => [row.expense_id, toBalance(row)]));
  }

  async methods(businessId: string): Promise<string[]> {
    const response = await this.db.rpc('payment_method_options', { p_business_id: businessId });
    assertSuccess(response);
    return z.array(z.string()).parse(response.data ?? []);
  }

  async customMethods(businessId: string): Promise<{ id: string; name: string }[]> {
    return parseRows(z.object({ id: z.string(), name: z.string() }), await this.db.from('payment_methods').select('id, name').eq('business_id', businessId).order('name'));
  }

  async addMethod(businessId: string, name: string): Promise<void> {
    assertSuccess(await this.db.from('payment_methods').insert({ business_id: businessId, name: name.trim() }));
  }

  async removeMethod(id: string): Promise<void> {
    assertSuccess(await this.db.from('payment_methods').delete().eq('id', id));
  }
}

const PARTY_COLUMNS = 'id, name, phone, email, location, notes, is_active';

const partySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    phone: z.string().nullable(),
    email: z.string().nullable().catch(null),
    location: z.string().nullable().catch(null),
    notes: z.string().nullable().catch(null),
    is_active: z.boolean(),
  })
  .transform((row): Party => ({ id: row.id, name: row.name, phone: row.phone, email: row.email, location: row.location, notes: row.notes, isActive: row.is_active }));

const toPartyRow = (input: PartyInput) => ({ name: input.name.trim(), phone: input.phone, email: input.email, location: input.location, notes: input.notes });

const summaryRow = z.object({
  party_id: z.string(),
  count: numeric,
  total: numeric,
  outstanding: numeric,
  last_on: z.string().nullable(),
});

// SAL-02, EXP-03: customers and suppliers share one shape.
export class SupabasePartyRepository implements PartyRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly table: 'customers' | 'suppliers',
  ) {}

  private get db() {
    return this.client.schema('records');
  }

  async list(businessId: string): Promise<Party[]> {
    return parseRows(partySchema, await this.db.from(this.table).select(PARTY_COLUMNS).eq('business_id', businessId).order('name').limit(500));
  }

  async get(id: string): Promise<Party> {
    return parseRow(partySchema, await this.db.from(this.table).select(PARTY_COLUMNS).eq('id', id).single());
  }

  async create(businessId: string, input: PartyInput): Promise<string> {
    return parseRow(idSchema, await this.db.from(this.table).insert({ business_id: businessId, ...toPartyRow(input) }).select('id').single()).id;
  }

  async update(id: string, input: PartyInput): Promise<void> {
    assertSuccess(await this.db.from(this.table).update(toPartyRow(input)).eq('id', id));
  }

  async setActive(id: string, isActive: boolean): Promise<void> {
    assertSuccess(await this.db.from(this.table).update({ is_active: isActive }).eq('id', id));
  }

  async summaries(businessId: string): Promise<PartySummary[]> {
    const customers = this.table === 'customers';
    const response = await this.db.rpc(customers ? 'customer_summaries' : 'supplier_summaries', { p_business_id: businessId });
    assertSuccess(response);
    const rows = z.array(z.record(z.string(), z.unknown())).parse(response.data ?? []);
    return rows.map((row) => {
      const parsed = summaryRow.parse({
        party_id: customers ? row.customer_id : row.supplier_id,
        count: customers ? row.sales_count : row.purchases_count,
        total: customers ? row.total_sales : row.total_spent,
        outstanding: row.outstanding,
        last_on: customers ? row.last_sale_on : row.last_purchase_on,
      });
      return { partyId: parsed.party_id, count: parsed.count, total: parsed.total, outstanding: parsed.outstanding, lastOn: parsed.last_on };
    });
  }

  async findOrCreate(businessId: string, name: string): Promise<string> {
    const trimmed = name.trim();
    const existing = await this.db.from(this.table).select('id').eq('business_id', businessId).eq('name', trimmed).maybeSingle();
    assertSuccess(existing);
    if (existing.data) return idSchema.parse(existing.data).id;
    return parseRow(idSchema, await this.db.from(this.table).insert({ business_id: businessId, name: trimmed }).select('id').single()).id;
  }
}
