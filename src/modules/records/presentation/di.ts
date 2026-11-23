import { createDependencies } from '@/core/di/createDependencies';
import type { BusinessFileStore } from '@/core/files/types';

import type { ActivityFeedSource } from '../domain/payments';
import type { ReceiptReader } from '../domain/receipts';
import type { CategoryRepository, ExpenseRepository, PartyRepository, PaymentRepository, ProductRepository, SalesRepository } from '../domain/repositories';

export type RecordsDependencies = {
  sales: SalesRepository;
  expenses: ExpenseRepository;
  products: ProductRepository;
  categories: CategoryRepository;
  files: BusinessFileStore;
  receipts: ReceiptReader;
  // Records change request sections 3 to 7.
  payments: PaymentRepository;
  customers: PartyRepository;
  suppliers: PartyRepository;
  // REC-02: activities for All records, from the operations module through src/composition.
  activityFeed: ActivityFeedSource;
};

export const { Provider: RecordsDependenciesProvider, useDependencies: useRecordsDependencies } =
  createDependencies<RecordsDependencies>('Records');
