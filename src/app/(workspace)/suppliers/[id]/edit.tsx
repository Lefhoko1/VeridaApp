import { useLocalSearchParams } from 'expo-router';

import { goBack } from '@/composition/navigation';
import { PartyFormScreen } from '@/modules/records';

export default function EditSupplierRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PartyFormScreen kind="supplier" partyId={id} onDone={goBack} />;
}
