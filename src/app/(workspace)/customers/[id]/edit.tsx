import { useLocalSearchParams } from 'expo-router';

import { goBack } from '@/composition/navigation';
import { PartyFormScreen } from '@/modules/records';

export default function EditCustomerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PartyFormScreen kind="customer" partyId={id} onDone={goBack} />;
}
