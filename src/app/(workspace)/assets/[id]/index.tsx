import { router, useLocalSearchParams } from 'expo-router';

import { AssetProfileScreen } from '@/modules/operations';

export default function AssetProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <AssetProfileScreen
      assetId={id}
      onEdit={() => router.push({ pathname: '/assets/[id]/edit', params: { id } })}
      onOpenStaff={(staff) => router.push({ pathname: '/staff/[id]', params: { id: staff } })}
    />
  );
}
