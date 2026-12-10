import { View } from 'react-native';
import { Divider, List, SegmentedButtons, Text } from 'react-native-paper';

import {
  BarRow,
  Button,
  DateField,
  EmptyState,
  ErrorView,
  FieldGrid,
  FormField,
  LoadingView,
  Notice,
  Panel,
  ProfileHeader,
  Row,
  Screen,
  SectionHeader,
  SegmentedControl,
  SelectField,
  StatusPill,
  useWideLayout,
} from '@/design-system';

import { useProjectDetailViewModel, useProjectFormViewModel, useProjectsViewModel } from '../viewmodels/useProjectViewModels';
import { TaskRows, partStyles } from './planParts';

// Tasks & Projects: the projects a business is running, each with how far its tasks have got.
export function ProjectList({ onNewProject, onOpenProject }: { onNewProject: () => void; onOpenProject: (id: string) => void }) {
  const vm = useProjectsViewModel();
  const wide = useWideLayout();
  return (
    <>
      <Row wrap>
        {vm.canCreate ? (
          <Button mode="contained" icon={wide ? undefined : 'folder-plus-outline'} onPress={onNewProject}>
            New project
          </Button>
        ) : null}
      </Row>
      {vm.hasAny ? (
        wide ? (
          <SegmentedControl label="Show" options={vm.filterOptions} value={vm.filter} onChange={vm.setFilter} />
        ) : (
          <SegmentedButtons value={vm.filter} onValueChange={vm.setFilter} buttons={vm.filterOptions} density="small" />
        )
      ) : null}
      {vm.loading ? (
        <LoadingView />
      ) : vm.error ? (
        <ErrorView message={vm.error} onRetry={vm.retry} />
      ) : vm.items.length === 0 ? (
        <EmptyState
          illustration="growth"
          title={vm.hasAny ? 'No projects here.' : 'No projects yet.'}
          description="A project gathers the tasks for one piece of work, such as building a new layer house. Everyday tasks don't need one."
        />
      ) : (
        <Panel>
          {vm.items.map((project, index) => (
            <View key={project.id}>
              {index > 0 ? <Divider /> : null}
              <List.Item
                title={project.name}
                description={[project.summary, project.dates, project.goal ? `For: ${project.goal}` : null].filter(Boolean).join(' · ')}
                descriptionNumberOfLines={2}
                onPress={() => onOpenProject(project.id)}
                accessibilityLabel={`${project.name}, ${project.statusLabel}, ${project.summary}`}
                right={() => (
                  <View style={partStyles.rowEnd}>
                    {project.overdue > 0 ? <StatusPill label={`${project.overdue} overdue`} tone="danger" /> : null}
                    <StatusPill label={project.statusLabel} tone={project.tone} />
                  </View>
                )}
              />
              {project.ratio !== null ? <BarRow label="" ratio={project.ratio} value="" /> : null}
            </View>
          ))}
        </Panel>
      )}
    </>
  );
}

type ProjectProfileProps = {
  projectId: string;
  onEdit: () => void;
  onAddTask: () => void;
  onOpenTask: (id: string) => void;
  onOpenGoal: (id: string) => void;
};

export function ProjectProfileScreen({ projectId, onEdit, onAddTask, onOpenTask, onOpenGoal }: ProjectProfileProps) {
  const vm = useProjectDetailViewModel(projectId);
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.project) return <ErrorView message={vm.error ?? 'This project could not be found.'} />;
  const { project, progress } = vm;

  return (
    <Screen>
      <ProfileHeader icon="folder-outline" title={project.name} subtitle={project.dates ?? undefined} status={{ label: project.statusLabel, tone: project.tone }} />
      {project.statusReason && (project.status === 'cancelled' || project.status === 'on_hold') ? <Notice tone="info">{project.statusReason}</Notice> : null}
      {project.description ? (
        <Panel>
          <Text>{project.description}</Text>
        </Panel>
      ) : null}

      <Panel>
        <SectionHeader title="Progress" description="Counted from the project's tasks. Cancelled tasks are left out." />
        {progress.ratio !== null ? <BarRow label={progress.summary} ratio={progress.ratio} value={`${Math.round(progress.ratio * 100)}%`} /> : <Text style={partStyles.muted}>{progress.summary}</Text>}
        {progress.overdue > 0 || progress.blocked > 0 ? (
          <Row wrap>
            {progress.overdue > 0 ? <StatusPill label={`${progress.overdue} overdue`} tone="danger" /> : null}
            {progress.blocked > 0 ? <StatusPill label={`${progress.blocked} blocked`} tone="khaki" /> : null}
          </Row>
        ) : null}
      </Panel>

      {vm.goal ? (
        <Panel>
          <SectionHeader title="Serves the goal" />
          <List.Item title={vm.goal.title} left={(p) => <List.Icon {...p} icon="flag-outline" />} onPress={() => onOpenGoal(vm.goal?.id ?? '')} />
        </Panel>
      ) : null}

      <Panel>
        <SectionHeader
          title="Tasks to do"
          action={
            vm.canAddTask ? (
              <Button compact icon="plus" onPress={onAddTask}>
                Add task
              </Button>
            ) : undefined
          }
        />
        <TaskRows items={vm.openTasks} onOpen={onOpenTask} empty={project.closed ? 'This project is closed.' : 'Nothing left to do. Add a task, or mark the project completed.'} />
      </Panel>

      {vm.doneTasks.length > 0 ? (
        <Panel>
          <SectionHeader title="Done" />
          <TaskRows items={vm.doneTasks} onOpen={onOpenTask} empty="" />
        </Panel>
      ) : null}

      {vm.canEdit ? (
        <Button mode="contained-tonal" icon="pencil-outline" onPress={onEdit}>
          Edit project
        </Button>
      ) : null}
    </Screen>
  );
}

export function ProjectFormScreen({ projectId, goalId, onDone }: { projectId?: string; goalId?: string; onDone: (id: string) => void }) {
  const vm = useProjectFormViewModel({ projectId, goalId, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError) return <ErrorView message={vm.loadError} />;
  const { values, errors, setValue } = vm.form;

  return (
    <Screen variant="form">
      <Panel>
        <FormField label="Project" value={values.name} onChangeText={(v) => setValue('name', v)} error={errors.name} placeholder="e.g. Build a second layer house" />
        <FormField label="What it is for (optional)" value={values.description} onChangeText={(v) => setValue('description', v)} error={errors.description} multiline />
      </Panel>
      <Panel>
        <FieldGrid>
          <DateField label="Starts (optional)" value={values.startOn} onChangeText={(v) => setValue('startOn', v)} error={errors.startOn} />
          <DateField label="Target date (optional)" value={values.targetOn} onChangeText={(v) => setValue('targetOn', v)} error={errors.targetOn} />
          <SelectField label="Status" value={values.status} options={vm.statusOptions} onChange={(v) => setValue('status', v)} error={errors.status} />
          <SelectField label="Goal it serves (optional)" value={values.goalId} options={vm.goalOptions} onChange={(v) => setValue('goalId', v)} error={errors.goalId} />
        </FieldGrid>
        {vm.needsReason ? (
          <FormField
            label={values.status === 'cancelled' ? 'Why is it cancelled?' : 'Why is it on hold? (optional)'}
            value={values.statusReason}
            onChangeText={(v) => setValue('statusReason', v)}
            error={errors.statusReason}
          />
        ) : null}
      </Panel>
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.saving} disabled={vm.saving}>
          {vm.isEditing ? 'Save changes' : 'Create project'}
        </Button>
      ) : null}
    </Screen>
  );
}
