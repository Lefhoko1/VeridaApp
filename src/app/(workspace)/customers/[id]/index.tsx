import { router, useLocalSearchParams } from 'expo-router';

import { PartyProfileScreen } from '@/modules/records';

export default function CustomerProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PartyProfileScreen
      kind="customer"
      partyId={id}
      onEdit={() => router.push({ pathname: '/customers/[id]/edit', params: { id } })}
      onRecord={(customer) => router.push({ pathname: '/sales/new', params: { customer } })}
      onOpenRecord={(record) => router.push({ pathname: '/sales/[id]', params: { id: record } })}
    />
  );
}
