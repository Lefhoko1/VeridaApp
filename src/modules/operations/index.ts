import type { BusinessFileStore } from '@/core/files/types';
import type { SupabaseClient } from '@/core/supabase/client';

import { SupabaseActivityRepository } from './data/SupabaseActivityRepository';
import { SupabaseFlockRepository } from './data/SupabaseFlockRepository';
import { SupabaseAssetRepository, SupabaseStaffRepository } from './data/SupabaseResourceRepositories';
import type { RelatedRecordsSource } from './domain/models';
import type { OperationsDependencies } from './presentation/di';

export function createOperationsDependencies(client: SupabaseClient, files: BusinessFileStore, related: RelatedRecordsSource): OperationsDependencies {
  return {
    activities: new SupabaseActivityRepository(client),
    flocks: new SupabaseFlockRepository(client),
    staff: new SupabaseStaffRepository(client),
    assets: new SupabaseAssetRepository(client),
    files,
    related,
  };
}

export { ACTIVITY_STATUS_LABELS } from './domain/models';
export type { RelatedOption, RelatedRecordsSource } from './domain/models';
export { OperationsDependenciesProvider } from './presentation/di';
export { ActivityProfileScreen, FlockProfileScreen } from './presentation/views/operationsProfiles';
export { ActivityFormScreen, ActivityList, FlockFormScreen, FlockListScreen, ImportActivityScreen } from './presentation/views/operationsScreens';
export { ActivitySettingsScreen } from './presentation/views/activityFields';
export { AssetFormScreen, AssetProfileScreen, ResourcesList, StaffFormScreen, StaffProfileScreen, type ResourceKind } from './presentation/views/resourceScreens';
