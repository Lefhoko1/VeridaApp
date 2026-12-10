import { createDependencies } from '@/core/di/createDependencies';
import type { BusinessFileStore } from '@/core/files/types';

import type { RelatedRecordsSource } from '../domain/models';
import type { ActivityRepository, AssetRepository, FlockRepository, StaffRepository } from '../domain/repositories';

export type OperationsDependencies = {
  activities: ActivityRepository;
  flocks: FlockRepository;
  // People & Business Resources.
  staff: StaffRepository;
  assets: AssetRepository;
  files: BusinessFileStore;
  related: RelatedRecordsSource;
};

export const { Provider: OperationsDependenciesProvider, useDependencies: useOperationsDependencies } =
  createDependencies<OperationsDependencies>('Operations');
