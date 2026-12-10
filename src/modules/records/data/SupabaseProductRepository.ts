import { z } from 'zod';

import type { SupabaseClient } from '@/core/supabase/client';
import { assertSuccess, nullableNumeric, numeric, parseRow, parseRows } from '@/core/supabase/response';

import type { StockAdjustment, StockMovement } from '../domain/inventory';
import type { CategoryKind, CategoryOption, Product, ProductInput } from '../domain/models';
import type { CategoryRepository, ProductRepository } from '../domain/repositories';
import { escapeForSearch, LIST_LIMIT } from './query';

const COLUMNS = 'id, kind, name, category, description, unit, selling_price, is_active, image_path, track_stock, stock_on_hand, reorder_level, cost_price';

const rowSchema = z
  .object({
    id: z.string(),
    kind: z.enum(['product', 'service']),
    name: z.string(),
    category: z.string().nullable(),
    description: z.string().nullable(),
    unit: z.string(),
    selling_price: numeric,
    is_active: z.boolean(),
    image_path: z.string().nullable(),
    track_stock: z.boolean().catch(false),
    stock_on_hand: numeric.catch(0),
    reorder_level: nullableNumeric.catch(null),
    cost_price: nullableNumeric.catch(null),
  })
  .transform(
    (row): Product => ({
      id: row.id,
      kind: row.kind,
      name: row.name,
      category: row.category,
      description: row.description,
      unit: row.unit,
      sellingPrice: row.selling_price,
      isActive: row.is_active,
      imagePath: row.image_path,
      trackStock: row.track_stock,
      stockOnHand: row.stock_on_hand,
      reorderLevel: row.reorder_level,
      costPrice: row.cost_price,
    }),
  );

const movementSchema = z
  .object({
    id: z.string(),
    occurred_on: z.string(),
    kind: z.enum(['sale', 'purchase', 'added', 'removed', 'count', 'correction']),
    quantity_change: numeric,
    quantity_after: numeric,
    sale_id: z.string().nullable(),
    expense_id: z.string().nullable(),
    reason: z.string().nullable(),
    created_at: z.string(),
  })
  .transform(
    (row): StockMovement => ({
      id: row.id,
      occurredOn: row.occurred_on,
      kind: row.kind,
      quantityChange: row.quantity_change,
      quantityAfter: row.quantity_after,
      saleId: row.sale_id,
      expenseId: row.expense_id,
      reason: row.reason,
      createdAt: row.created_at,
    }),
  );

const toRow = (input: ProductInput) => ({
  kind: input.kind,
  name: input.name,
  category: input.category,
  description: input.description,
  unit: input.unit,
  selling_price: input.sellingPrice,
  // Only sent when the form manages a file, so imports and older callers leave it alone.
  ...(input.imagePath !== undefined ? { image_path: input.imagePath } : {}),
  ...(input.trackStock !== undefined ? { track_stock: input.trackStock } : {}),
  ...(input.reorderLevel !== undefined ? { reorder_level: input.reorderLevel } : {}),
  ...(input.costPrice !== undefined ? { cost_price: input.costPrice } : {}),
});

export class SupabaseProductRepository implements ProductRepository {
  constructor(private readonly client: SupabaseClient) {}

  private get db() {
    return this.client.schema('records');
  }

  async list(businessId: string, search?: string): Promise<Product[]> {
    let query = this.db.from('products').select(COLUMNS).eq('business_id', businessId);
    if (search) {
      const term = escapeForSearch(search);
      query = query.or(`name.ilike.%${term}%,category.ilike.%${term}%`);
    }
    return parseRows(rowSchema, await query.order('is_active', { ascending: false }).order('name').limit(LIST_LIMIT));
  }

  async get(id: string): Promise<Product> {
    return parseRow(rowSchema, await this.db.from('products').select(COLUMNS).eq('id', id).single());
  }

  async create(businessId: string, input: ProductInput): Promise<void> {
    assertSuccess(await this.db.from('products').insert({ business_id: businessId, ...toRow(input) }));
  }

  async update(id: string, input: ProductInput): Promise<void> {
    assertSuccess(await this.db.from('products').update(toRow(input)).eq('id', id));
  }

  async setActive(id: string, isActive: boolean): Promise<void> {
    assertSuccess(await this.db.from('products').update({ is_active: isActive }).eq('id', id));
  }

  async remove(id: string): Promise<void> {
    assertSuccess(await this.db.from('products').delete().eq('id', id));
  }

  async adjustStock(productId: string, adjustment: StockAdjustment): Promise<number> {
    return parseRow(
      numeric,
      await this.db.rpc('adjust_stock', {
        p_product_id: productId,
        p_mode: adjustment.mode,
        p_quantity: adjustment.quantity,
        p_reason: adjustment.reason ?? '',
        p_on: adjustment.occurredOn,
      }),
    );
  }

  async movements(productId: string): Promise<StockMovement[]> {
    return parseRows(
      movementSchema,
      await this.db
        .from('stock_movements')
        .select('id, occurred_on, kind, quantity_change, quantity_after, sale_id, expense_id, reason, created_at')
        .eq('product_id', productId)
        .order('created_at', { ascending: false })
        .limit(LIST_LIMIT),
    );
  }
}

const categoryOptionSchema = z
  .object({ name: z.string(), group_code: z.string().nullable(), group_name: z.string().nullable() })
  .transform((row): CategoryOption => ({ name: row.name, groupCode: row.group_code, groupName: row.group_name }));

export class SupabaseCategoryRepository implements CategoryRepository {
  constructor(private readonly client: SupabaseClient) {}

  async list(businessId: string, kind: CategoryKind): Promise<string[]> {
    return parseRows(
      z.string(),
      await this.client.schema('records').rpc('list_categories', { p_business_id: businessId, p_kind: kind }),
    );
  }

  async listOptions(businessId: string, kind: CategoryKind): Promise<CategoryOption[]> {
    return parseRows(
      categoryOptionSchema,
      await this.client.schema('records').rpc('category_options', { p_business_id: businessId, p_kind: kind }),
    );
  }

  async add(businessId: string, kind: CategoryKind, name: string): Promise<void> {
    assertSuccess(await this.client.schema('records').from('custom_categories').insert({ business_id: businessId, kind, name }));
  }
}
