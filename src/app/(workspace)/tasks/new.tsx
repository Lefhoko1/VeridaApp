import { router, useLocalSearchParams } from 'expo-router';

import { TaskFormScreen } from '@/modules/plan';

export default function NewTaskRoute() {
  // goal or project: started from one. title and dueOn: handed over by Ask Verida, for the person to review.
  const { goal, project, title, dueOn } = useLocalSearchParams<{ goal?: string; project?: string; title?: string; dueOn?: string }>();
  return (
    <TaskFormScreen
      goalId={goal}
      projectId={project}
      prefill={{ title, dueOn }}
      onDone={(id) => router.replace({ pathname: '/tasks/[id]', params: { id } })}
      onSeriesCreated={(id) => router.replace({ pathname: '/series/[id]', params: { id } })}
      onQueued={() => router.back()}
    />
  );
}
