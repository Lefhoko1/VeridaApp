import { router } from 'expo-router';

import { PartyFormScreen } from '@/modules/records';

export default function NewSupplierRoute() {
  return <PartyFormScreen kind="supplier" onDone={(id) => router.replace({ pathname: '/suppliers/[id]', params: { id } })} />;
}
