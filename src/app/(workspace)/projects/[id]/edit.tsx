import { router, useLocalSearchParams } from 'expo-router';

import { ProjectFormScreen } from '@/modules/plan';

export default function EditProjectRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProjectFormScreen projectId={id} onDone={() => router.back()} />;
}
