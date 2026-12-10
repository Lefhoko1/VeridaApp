import { router, useLocalSearchParams } from 'expo-router';

import { ProjectFormScreen } from '@/modules/plan';

export default function NewProjectRoute() {
  // goal: started from a goal.
  const { goal } = useLocalSearchParams<{ goal?: string }>();
  return <ProjectFormScreen goalId={goal} onDone={(id) => router.replace({ pathname: '/projects/[id]', params: { id } })} />;
}
