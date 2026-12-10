import { z } from 'zod';

import type { SupabaseClient } from '@/core/supabase/client';
import { assertSuccess, nullableNumeric, parseRow, parseRows } from '@/core/supabase/response';

import type { Asset, AssetInput, Staff, StaffInput } from '../domain/models';
import type { AssetRepository, StaffRepository } from '../domain/repositories';

const idSchema = z.object({ id: z.string() });

const STAFF_COLUMNS = 'id, full_name, job_title, phone, employment_type, pay_amount, pay_period, start_on, end_on, status, notes';

const staffSchema = z
  .object({
    id: z.string(),
    full_name: z.string(),
    job_title: z.string().nullable(),
    phone: z.string().nullable(),
    employment_type: z.enum(['full_time', 'part_time', 'casual', 'contract', 'family']),
    pay_amount: nullableNumeric,
    pay_period: z.enum(['hour', 'day', 'week', 'month']).nullable(),
    start_on: z.string().nullable(),
    end_on: z.string().nullable(),
    status: z.enum(['active', 'left']),
    notes: z.string().nullable(),
  })
  .transform(
    (row): Staff => ({
      id: row.id,
      fullName: row.full_name,
      jobTitle: row.job_title,
      phone: row.phone,
      employmentType: row.employment_type,
      payAmount: row.pay_amount,
      payPeriod: row.pay_period,
      startOn: row.start_on,
      endOn: row.end_on,
      status: row.status,
      notes: row.notes,
    }),
  );

const toStaffRow = (input: StaffInput) => ({
  full_name: input.fullName,
  job_title: input.jobTitle,
  phone: input.phone,
  employment_type: input.employmentType,
  pay_amount: input.payAmount,
  pay_period: input.payPeriod,
  start_on: input.startOn,
  end_on: input.endOn,
  status: input.status,
  notes: input.notes,
});

export class SupabaseStaffRepository implements StaffRepository {
  constructor(private readonly client: SupabaseClient) {}

  private get db() {
    return this.client.schema('operations');
  }

  async list(businessId: string): Promise<Staff[]> {
    return parseRows(staffSchema, await this.db.from('staff').select(STAFF_COLUMNS).eq('business_id', businessId).order('status').order('full_name').limit(500));
  }

  async get(id: string): Promise<Staff> {
    return parseRow(staffSchema, await this.db.from('staff').select(STAFF_COLUMNS).eq('id', id).single());
  }

  async create(businessId: string, input: StaffInput): Promise<string> {
    return parseRow(idSchema, await this.db.from('staff').insert({ business_id: businessId, ...toStaffRow(input) }).select('id').single()).id;
  }

  async update(id: string, input: StaffInput): Promise<void> {
    assertSuccess(await this.db.from('staff').update(toStaffRow(input)).eq('id', id));
  }
}

const ASSET_COLUMNS = 'id, name, kind, acquired_on, purchase_value, current_value, condition, location, keeper_id, status, disposed_on, notes';

const assetSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    kind: z.enum(['equipment', 'vehicle', 'building', 'land', 'livestock', 'tools', 'other']),
    acquired_on: z.string().nullable(),
    purchase_value: nullableNumeric,
    current_value: nullableNumeric,
    condition: z.enum(['new', 'good', 'fair', 'poor', 'out_of_service']),
    location: z.string().nullable(),
    keeper_id: z.string().nullable(),
    status: z.enum(['in_use', 'disposed']),
    disposed_on: z.string().nullable(),
    notes: z.string().nullable(),
  })
  .transform(
    (row): Asset => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      acquiredOn: row.acquired_on,
      purchaseValue: row.purchase_value,
      currentValue: row.current_value,
      condition: row.condition,
      location: row.location,
      keeperId: row.keeper_id,
      status: row.status,
      disposedOn: row.disposed_on,
      notes: row.notes,
    }),
  );

const toAssetRow = (input: AssetInput) => ({
  name: input.name,
  kind: input.kind,
  acquired_on: input.acquiredOn,
  purchase_value: input.purchaseValue,
  current_value: input.currentValue,
  condition: input.condition,
  location: input.location,
  keeper_id: input.keeperId,
  status: input.status,
  disposed_on: input.disposedOn,
  notes: input.notes,
});

export class SupabaseAssetRepository implements AssetRepository {
  constructor(private readonly client: SupabaseClient) {}

  private get db() {
    return this.client.schema('operations');
  }

  async list(businessId: string): Promise<Asset[]> {
    return parseRows(assetSchema, await this.db.from('assets').select(ASSET_COLUMNS).eq('business_id', businessId).order('status', { ascending: false }).order('name').limit(500));
  }

  async get(id: string): Promise<Asset> {
    return parseRow(assetSchema, await this.db.from('assets').select(ASSET_COLUMNS).eq('id', id).single());
  }

  async create(businessId: string, input: AssetInput): Promise<string> {
    return parseRow(idSchema, await this.db.from('assets').insert({ business_id: businessId, ...toAssetRow(input) }).select('id').single()).id;
  }

  async update(id: string, input: AssetInput): Promise<void> {
    assertSuccess(await this.db.from('assets').update(toAssetRow(input)).eq('id', id));
  }
}
