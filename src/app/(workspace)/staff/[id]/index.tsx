import { router, useLocalSearchParams } from 'expo-router';

import { StaffProfileScreen } from '@/modules/operations';

export default function StaffProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StaffProfileScreen
      staffId={id}
      onEdit={() => router.push({ pathname: '/staff/[id]/edit', params: { id } })}
      onOpenAsset={(asset) => router.push({ pathname: '/assets/[id]', params: { id: asset } })}
    />
  );
}
