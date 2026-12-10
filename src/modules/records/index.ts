import type { BusinessFileStore } from '@/core/files/types';
import type { SupabaseClient } from '@/core/supabase/client';

import { SupabaseExpenseRepository } from './data/SupabaseExpenseRepository';
import { SupabasePartyRepository, SupabasePaymentRepository } from './data/SupabasePaymentRepository';
import { SupabaseCategoryRepository, SupabaseProductRepository } from './data/SupabaseProductRepository';
import { SupabaseSalesRepository } from './data/SupabaseSalesRepository';
import type { ActivityFeedSource } from './domain/payments';
import type { ReceiptReader } from './domain/receipts';
import type { RecordsDependencies } from './presentation/di';

export function createRecordsDependencies(
  client: SupabaseClient,
  services: { files: BusinessFileStore; receipts: ReceiptReader; activityFeed: ActivityFeedSource },
): RecordsDependencies {
  return {
    sales: new SupabaseSalesRepository(client),
    expenses: new SupabaseExpenseRepository(client),
    products: new SupabaseProductRepository(client),
    categories: new SupabaseCategoryRepository(client),
    payments: new SupabasePaymentRepository(client),
    customers: new SupabasePartyRepository(client, 'customers'),
    suppliers: new SupabasePartyRepository(client, 'suppliers'),
    ...services,
  };
}

export type { ActivityFeedItem, ActivityFeedSource } from './domain/payments';
export type { ReceiptKind, ReceiptReader, ReceiptReading } from './domain/receipts';
export { RecordsDependenciesProvider } from './presentation/di';
export { ImportExpensesScreen, ImportSalesScreen } from './presentation/views/recordImportScreens';
export { ExpenseFormScreen, ProductFormScreen, SaleFormScreen } from './presentation/views/recordForms';
export { ExpenseProfileScreen, ProductProfileScreen, SaleProfileScreen } from './presentation/views/recordProfiles';
export { AllRecordsList, ExpenseList, PaymentList, ProductListScreen, SalesList } from './presentation/views/recordLists';
export { PaymentFormScreen, PaymentMethodsScreen, PaymentProfileScreen } from './presentation/views/paymentScreens';
export { StockAdjustScreen } from './presentation/views/stockScreens';
export { PartyFormScreen, PartyList, PartyProfileScreen } from './presentation/views/partyScreens';
export type { PartyKind } from './domain/payments';
