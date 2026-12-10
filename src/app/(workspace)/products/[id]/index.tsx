import { router, useLocalSearchParams } from 'expo-router';

import { goBack } from '@/composition/navigation';
import { ProductProfileScreen } from '@/modules/records';

export default function ProductProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ProductProfileScreen
      productId={id}
      onEdit={() => router.push({ pathname: '/products/[id]/edit', params: { id } })}
      onRemoved={goBack}
      onAdjustStock={() => router.push({ pathname: '/products/[id]/stock', params: { id } })}
      onOpenSale={(sale) => router.push({ pathname: '/sales/[id]', params: { id: sale } })}
      onOpenExpense={(expense) => router.push({ pathname: '/expenses/[id]', params: { id: expense } })}
    />
  );
}
