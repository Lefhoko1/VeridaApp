import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { errorMessage } from '@/core/errors/AppError';
import { formatDate, todayIso } from '@/core/format/format';
import { useForm } from '@/core/forms/useForm';
import { useFeedback } from '@/design-system';
import { useMemberOptions } from '@/modules/business';

import { PROJECT_STATUS_LABELS, isOpen, type Project, type ProjectInput, type ProjectProgress, type ProjectStatus } from '../../domain/models';
import { projectFormSchema } from '../../domain/validation';
import { taskRow, usePlanQueries } from './usePlanViewModels';

// Tasks & Projects. A project groups the tasks that deliver one piece of work. Most tasks belong to
// no project, so nothing here asks for one; it only gathers the tasks that do.

export type ProjectFilter = 'open' | 'closed' | 'all';

const isClosed = (status: ProjectStatus) => status === 'completed' || status === 'cancelled';

export const PROJECT_TONES: Record<ProjectStatus, 'ok' | 'warn' | 'neutral' | 'khaki'> = {
  planned: 'neutral',
  active: 'ok',
  on_hold: 'warn',
  completed: 'ok',
  cancelled: 'khaki',
};

// What a project's tasks add up to, in words and as a bar. The database counts; this only words it.
export function describeProjectProgress(progress: ProjectProgress | undefined) {
  if (!progress || progress.totalTasks === 0) return { summary: 'No tasks yet', ratio: null as number | null, overdue: 0, blocked: 0 };
  return {
    summary: `${progress.doneTasks} of ${progress.totalTasks} tasks done`,
    ratio: progress.doneTasks / progress.totalTasks,
    overdue: progress.overdueTasks,
    blocked: progress.blockedTasks,
  };
}

const projectDates = (project: Project) => {
  if (project.startOn && project.targetOn) return `${formatDate(project.startOn)} to ${formatDate(project.targetOn)}`;
  if (project.targetOn) return `Due ${formatDate(project.targetOn)}`;
  if (project.startOn) return `From ${formatDate(project.startOn)}`;
  return null;
};

function useProjectQueries() {
  const queries = usePlanQueries();
  const { plan, business, scope, enabled } = queries;
  const projects = useQuery({ queryKey: [...scope, 'projects'], queryFn: () => plan.listProjects(business.id), enabled });
  const progress = useQuery({ queryKey: [...scope, 'projects', 'progress'], queryFn: () => plan.projectProgress(business.id), enabled });
  return { ...queries, projects, progress };
}

export function useProjectsViewModel() {
  const { projects, progress, goals, can, enabled } = useProjectQueries();
  const [filter, setFilter] = useState<ProjectFilter>('open');
  const counts = new Map((progress.data ?? []).map((row) => [row.projectId, row]));
  const goalTitle = new Map((goals.data ?? []).map((goal) => [goal.id, goal.title]));

  const items = (projects.data ?? [])
    .filter((project) => (filter === 'all' ? true : filter === 'open' ? !isClosed(project.status) : isClosed(project.status)))
    .map((project) => ({
      id: project.id,
      name: project.name,
      status: project.status,
      statusLabel: PROJECT_STATUS_LABELS[project.status],
      tone: PROJECT_TONES[project.status],
      dates: projectDates(project),
      goal: project.goalId ? (goalTitle.get(project.goalId) ?? null) : null,
      ...describeProjectProgress(counts.get(project.id)),
    }));

  return {
    loading: enabled && projects.isPending,
    error: projects.error ? errorMessage(projects.error) : null,
    retry: () => void projects.refetch(),
    canCreate: can('plan.projects'),
    filter,
    setFilter: (value: string) => setFilter(value as ProjectFilter),
    filterOptions: [
      { value: 'open', label: 'Open' },
      { value: 'closed', label: 'Finished' },
      { value: 'all', label: 'All' },
    ],
    items,
    hasAny: (projects.data ?? []).length > 0,
  };
}

export function useProjectDetailViewModel(projectId: string) {
  const { plan, scope, tasks, goals, can, progress } = useProjectQueries();
  const members = useMemberOptions();
  const project = useQuery({ queryKey: [...scope, 'projects', projectId], queryFn: () => plan.getProject(projectId) });
  const today = todayIso();
  const own = (tasks.data ?? []).filter((task) => task.projectId === projectId);
  const goal = project.data?.goalId ? (goals.data ?? []).find((g) => g.id === project.data?.goalId) : undefined;
  const p = project.data;

  return {
    loading: project.isPending,
    error: project.error ? errorMessage(project.error) : null,
    project: p
      ? {
          ...p,
          statusLabel: PROJECT_STATUS_LABELS[p.status],
          tone: PROJECT_TONES[p.status],
          dates: projectDates(p),
          closed: isClosed(p.status),
        }
      : null,
    goal: goal ? { id: goal.id, title: goal.title } : null,
    progress: describeProjectProgress((progress.data ?? []).find((row) => row.projectId === projectId)),
    openTasks: own.filter(isOpen).map((task) => taskRow(task, today, members.nameOf)),
    doneTasks: own.filter((task) => !isOpen(task) && task.status !== 'cancelled').map((task) => taskRow(task, today, members.nameOf)),
    canEdit: can('plan.projects'),
    canAddTask: can('plan.tasks') && Boolean(p && !isClosed(p.status)),
  };
}

const NEW_PROJECT = { name: '', description: '', goalId: '', status: 'active', statusReason: '', startOn: '', targetOn: '' };

export function useProjectFormViewModel({ projectId, goalId, onDone }: { projectId?: string; goalId?: string; onDone: (id: string) => void }) {
  const { plan, business, can, scope, goals } = usePlanQueries();
  const feedback = useFeedback();
  const queryClient = useQueryClient();
  const form = useForm(projectFormSchema, { ...NEW_PROJECT, goalId: goalId ?? '', startOn: todayIso() });
  const { reset } = form;
  const existing = useQuery({ queryKey: [...scope, 'projects', projectId], queryFn: () => plan.getProject(projectId ?? ''), enabled: Boolean(projectId) });

  useEffect(() => {
    const project = existing.data;
    if (!project) return;
    reset({
      name: project.name,
      description: project.description ?? '',
      goalId: project.goalId ?? '',
      status: project.status,
      statusReason: project.statusReason ?? '',
      startOn: project.startOn ?? '',
      targetOn: project.targetOn ?? '',
    });
  }, [existing.data, reset]);

  const save = useMutation({
    mutationFn: (input: ProjectInput) => (projectId ? plan.updateProject(projectId, input).then(() => projectId) : plan.createProject(business.id, input)),
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: scope });
      feedback.success(projectId ? 'Project updated.' : 'Project created.');
      onDone(id);
    },
    onError: (error) => feedback.error(errorMessage(error)),
  });

  const openGoals = (goals.data ?? []).filter((goal) => goal.status !== 'completed' && goal.status !== 'cancelled' && goal.status !== 'expired');

  return {
    isEditing: Boolean(projectId),
    loading: Boolean(projectId) && existing.isPending,
    loadError: existing.error ? errorMessage(existing.error) : null,
    form,
    canSave: can('plan.projects'),
    saving: save.isPending,
    goalOptions: [{ value: '', label: 'No goal' }, ...openGoals.map((goal) => ({ value: goal.id, label: goal.title }))],
    statusOptions: (Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((value) => ({ value, label: PROJECT_STATUS_LABELS[value] })),
    needsReason: form.values.status === 'cancelled' || form.values.status === 'on_hold',
    submit: () => {
      const value = form.validate();
      if (value) save.mutate(value);
    },
  };
}
