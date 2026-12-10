import { router } from 'expo-router';

import { StaffFormScreen } from '@/modules/operations';

export default function NewStaffRoute() {
  return <StaffFormScreen onDone={(id) => router.replace({ pathname: '/staff/[id]', params: { id } })} />;
}
