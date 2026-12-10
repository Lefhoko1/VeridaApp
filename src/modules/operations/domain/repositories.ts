import type { ActivityGroupOption, Asset, AssetInput, ActivityInput, ActivityRecord, ActivityStatus, ActivityType, CustomActivityInput, Flock, FlockInput, Staff, StaffInput } from './models';

export interface ActivityRepository {
  // Every type the business's types offer, switched on or off, with its form fields.
  listTypes(businessId: string): Promise<ActivityType[]>;
  setTypeEnabled(businessId: string, activityTypeId: string, enabled: boolean): Promise<void>;
  // ACT-01 to ACT-03: the owner's own activities, and the groups they can go in.
  listGroups(): Promise<ActivityGroupOption[]>;
  saveCustomActivity(businessId: string, input: CustomActivityInput): Promise<string>;
  setStatus(id: string, status: Exclude<ActivityStatus, 'voided'>): Promise<void>;
  list(businessId: string, filter: { search?: string; activityTypeId?: string; from?: string }): Promise<ActivityRecord[]>;
  get(id: string): Promise<ActivityRecord>;
  create(businessId: string, input: ActivityInput): Promise<void>;
  // All rows are saved or none are.
  createMany(businessId: string, inputs: ActivityInput[]): Promise<void>;
  update(id: string, input: ActivityInput): Promise<void>;
  void(id: string, reason: string): Promise<void>;
}

export interface FlockRepository {
  list(businessId: string): Promise<Flock[]>;
  get(id: string): Promise<Flock>;
  create(businessId: string, input: FlockInput): Promise<void>;
  update(id: string, input: FlockInput): Promise<void>;
  setActive(id: string, isActive: boolean): Promise<void>;
}

// People & Business Resources. Nothing is deleted: staff leave and assets are disposed of.
export interface StaffRepository {
  list(businessId: string): Promise<Staff[]>;
  get(id: string): Promise<Staff>;
  create(businessId: string, input: StaffInput): Promise<string>;
  update(id: string, input: StaffInput): Promise<void>;
}

export interface AssetRepository {
  list(businessId: string): Promise<Asset[]>;
  get(id: string): Promise<Asset>;
  create(businessId: string, input: AssetInput): Promise<string>;
  update(id: string, input: AssetInput): Promise<void>;
}
