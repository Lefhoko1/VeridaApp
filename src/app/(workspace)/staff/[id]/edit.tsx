import { useLocalSearchParams } from 'expo-router';

import { goBack } from '@/composition/navigation';
import { StaffFormScreen } from '@/modules/operations';

export default function EditStaffRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StaffFormScreen staffId={id} onDone={goBack} />;
}
