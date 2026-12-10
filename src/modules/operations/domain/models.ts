// A question on an activity's form, configured by Verida staff (Activity Catalogue section 4).
export type ActivityFieldType = 'text' | 'integer' | 'decimal' | 'date' | 'time' | 'boolean' | 'select' | 'multi_select';

export type ActivityField = {
  code: string;
  label: string;
  help: string;
  dataType: ActivityFieldType;
  isRequired: boolean;
  unit: string | null;
  options: string[];
  minValue: number | null;
  maxValue: number | null;
};

export type QuantityMode = 'required' | 'optional' | 'none';

export type ActivityType = {
  id: string;
  code: string;
  name: string;
  description: string;
  groupCode: string;
  groupName: string;
  defaultUnit: string;
  quantityMode: QuantityMode;
  usesFlock: boolean;
  allowsNegative: boolean;
  minQuantity: number | null;
  maxQuantity: number | null;
  wholeNumbersOnly: boolean;
  notesRequired: boolean;
  allowedUnits: string[];
  // Whether this business uses it now, and whether new businesses start with it.
  isEnabled: boolean;
  enabledByDefault: boolean;
  fields: ActivityField[];
  // Records change request ACT-01: defined by this business rather than the standard catalogue.
  isCustom: boolean;
};

// ACT-01 to ACT-03: an activity a business defines, with its own group and unit.
export type CustomActivityInput = {
  id: string | null;
  name: string;
  groupCode: string;
  unit: string;
  quantityMode: QuantityMode;
  description: string | null;
  isActive: boolean;
};

export type ActivityGroupOption = { code: string; name: string };

// 'recorded' is a completed activity, the only status that counts in measures.
export type ActivityStatus = 'planned' | 'in_progress' | 'recorded' | 'requires_review' | 'cancelled' | 'voided';

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  recorded: 'Completed',
  requires_review: 'Needs review',
  cancelled: 'Cancelled',
  voided: 'Voided',
};

// An answer to one form field, as stored.
export type DetailValue = string | number | boolean | string[];

export type ActivityRecord = {
  id: string;
  activityTypeId: string;
  activityName: string;
  occurredOn: string;
  quantity: number | null;
  unit: string | null;
  flockId: string | null;
  notes: string | null;
  status: ActivityStatus;
  voidReason: string | null;
  // Where the receipts or other evidence are stored, if any were attached.
  receiptPaths: string[];
  details: Record<string, DetailValue>;
  formVersion: number | null;
  responsibleUserId: string | null;
  saleId: string | null;
  expenseId: string | null;
  productId: string | null;
};

export type ActivityInput = {
  activityTypeId: string;
  occurredOn: string;
  quantity: number | null;
  unit: string | null;
  flockId: string | null;
  notes: string | null;
  // Left out by imports, which never carry a receipt.
  receiptPaths?: string[];
  // Set when the record is created. Later changes go through setStatus.
  status?: Exclude<ActivityStatus, 'cancelled' | 'voided'>;
  details?: Record<string, DetailValue>;
  responsibleUserId?: string | null;
  saleId?: string | null;
  expenseId?: string | null;
  productId?: string | null;
};

// A sale, expense or product an activity can point to, without repeating its amount.
export type RelatedOption = { id: string; label: string };

// Where an activity's related records come from. The composition root connects it to the
// records module, so operations does not depend on it.
export type RelatedRecordsSource = {
  // People who can be responsible for an activity: the business's members.
  members(businessId: string): Promise<RelatedOption[]>;
  sales(businessId: string): Promise<RelatedOption[]>;
  expenses(businessId: string): Promise<RelatedOption[]>;
  products(businessId: string): Promise<RelatedOption[]>;
};

export type Flock = {
  id: string;
  name: string;
  breed: string | null;
  acquiredOn: string | null;
  initialCount: number | null;
  isActive: boolean;
};

export type FlockInput = {
  name: string;
  breed: string | null;
  acquiredOn: string | null;
  initialCount: number | null;
};

// ---------------------------------------------------------------------------------------------
// People & Business Resources: the people who work in the business and what it owns.

export type EmploymentType = 'full_time' | 'part_time' | 'casual' | 'contract' | 'family';
export type PayPeriod = 'hour' | 'day' | 'week' | 'month';
export type StaffStatus = 'active' | 'left';

export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full time',
  part_time: 'Part time',
  casual: 'Casual',
  contract: 'Contract',
  family: 'Family helper',
};

export const PAY_PERIOD_LABELS: Record<PayPeriod, string> = { hour: 'an hour', day: 'a day', week: 'a week', month: 'a month' };

export type Staff = {
  id: string;
  fullName: string;
  jobTitle: string | null;
  phone: string | null;
  employmentType: EmploymentType;
  payAmount: number | null;
  payPeriod: PayPeriod | null;
  startOn: string | null;
  endOn: string | null;
  status: StaffStatus;
  notes: string | null;
};

export type StaffInput = Omit<Staff, 'id'>;

export type AssetKind = 'equipment' | 'vehicle' | 'building' | 'land' | 'livestock' | 'tools' | 'other';
export type AssetCondition = 'new' | 'good' | 'fair' | 'poor' | 'out_of_service';
export type AssetStatus = 'in_use' | 'disposed';

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  equipment: 'Equipment',
  vehicle: 'Vehicle',
  building: 'Building',
  land: 'Land',
  livestock: 'Livestock',
  tools: 'Tools',
  other: 'Other',
};

export const ASSET_KIND_ICONS: Record<AssetKind, string> = {
  equipment: 'cog-outline',
  vehicle: 'truck-outline',
  building: 'office-building-outline',
  land: 'terrain',
  livestock: 'cow',
  tools: 'hammer-wrench',
  other: 'package-variant-closed',
};

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  new: 'New',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  out_of_service: 'Out of service',
};

export type Asset = {
  id: string;
  name: string;
  kind: AssetKind;
  acquiredOn: string | null;
  purchaseValue: number | null;
  currentValue: number | null;
  condition: AssetCondition;
  location: string | null;
  keeperId: string | null;
  status: AssetStatus;
  disposedOn: string | null;
  notes: string | null;
};

export type AssetInput = Omit<Asset, 'id'>;

// What the business owns, at today's value where known, otherwise what it cost.
export function assetsValue(assets: Asset[]): number {
  return assets.reduce((sum, asset) => (asset.status === 'in_use' ? sum + (asset.currentValue ?? asset.purchaseValue ?? 0) : sum), 0);
}

// Pay shown in one line, such as "P2,500 a month".
export function describePay(staff: Pick<Staff, 'payAmount' | 'payPeriod'>, money: (amount: number) => string): string | null {
  return staff.payAmount === null || staff.payPeriod === null ? null : `${money(staff.payAmount)} ${PAY_PERIOD_LABELS[staff.payPeriod]}`;
}
