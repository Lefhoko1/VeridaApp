import { useLocalSearchParams } from 'expo-router';

import { goBack } from '@/composition/navigation';
import { AssetFormScreen } from '@/modules/operations';

export default function EditAssetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AssetFormScreen assetId={id} onDone={goBack} />;
}
