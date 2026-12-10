import { useLocalSearchParams } from 'expo-router';

import { goBack } from '@/composition/navigation';
import { StockAdjustScreen } from '@/modules/records';

export default function StockAdjustRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StockAdjustScreen productId={id} onDone={goBack} />;
}
