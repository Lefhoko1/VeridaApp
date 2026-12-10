import { router, useLocalSearchParams } from 'expo-router';

import { ProjectProfileScreen } from '@/modules/plan';

export default function ProjectRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ProjectProfileScreen
      projectId={id}
      onEdit={() => router.push({ pathname: '/projects/[id]/edit', params: { id } })}
      onAddTask={() => router.push({ pathname: '/tasks/new', params: { project: id } })}
      onOpenTask={(task) => router.push({ pathname: '/tasks/[id]', params: { id: task } })}
      onOpenGoal={(goal) => router.push({ pathname: '/goals/[id]', params: { id: goal } })}
    />
  );
}
