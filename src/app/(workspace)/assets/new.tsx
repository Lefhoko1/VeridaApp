import { router } from 'expo-router';

import { AssetFormScreen } from '@/modules/operations';

export default function NewAssetRoute() {
  return <AssetFormScreen onDone={(id) => router.replace({ pathname: '/assets/[id]', params: { id } })} />;
}
