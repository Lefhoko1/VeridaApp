import { router } from 'expo-router';

import { PartyFormScreen } from '@/modules/records';

export default function NewCustomerRoute() {
  return <PartyFormScreen kind="customer" onDone={(id) => router.replace({ pathname: '/customers/[id]', params: { id } })} />;
}
