import { router, useLocalSearchParams } from 'expo-router';

import { PartyProfileScreen } from '@/modules/records';

export default function SupplierProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PartyProfileScreen
      kind="supplier"
      partyId={id}
      onEdit={() => router.push({ pathname: '/suppliers/[id]/edit', params: { id } })}
      onRecord={(supplier) => router.push({ pathname: '/expenses/new', params: { supplier } })}
      onOpenRecord={(record) => router.push({ pathname: '/expenses/[id]', params: { id: record } })}
    />
  );
}
