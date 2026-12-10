import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, List, Text } from 'react-native-paper';

import { formatDate, toIsoDate } from '@/core/format/format';
import { usePagination } from '@/core/lists/pagination';
import { BarRow, DataTable, Pagination, StatusPill, palette, spacing, supporting, useWideLayout, type StatusTone } from '@/design-system';

import type { GoalStatus, TaskPriority, TaskStatus } from '../../domain/models';

// Pieces shared by the Plan screens.

export const PRIORITY_TONES: Record<TaskPriority, StatusTone> = { urgent: 'danger', high: 'warn', normal: 'neutral', low: 'neutral' };
export const TASK_TONES: Record<TaskStatus, StatusTone> = { not_started: 'neutral', in_progress: 'warn', blocked: 'danger', completed: 'ok', cancelled: 'neutral' };
export const GOAL_TONES: Record<GoalStatus, StatusTone> = { active: 'ok', on_hold: 'neutral', at_risk: 'warn', completed: 'ok', cancelled: 'neutral', expired: 'neutral' };

export type TaskRowData = {
  id: string;
  title: string;
  priority: TaskPriority;
  priorityLabel: string;
  status: TaskStatus;
  statusLabel: string;
  dueOn: string | null;
  overdue: boolean;
  dueToday: boolean;
  assignee: string | null;
};

const dueText = (task: TaskRowData) => (task.overdue ? `Overdue, ${formatDate(task.dueOn ?? '')}` : task.dueToday ? 'Today' : task.dueOn ? formatDate(task.dueOn) : '—');

// The website's one chip per task, as the design draws it: what needs doing about it first, then its priority.
function TaskChip({ task }: { task: TaskRowData }) {
  if (task.status === 'cancelled' || task.status === 'completed') return <StatusPill label={task.statusLabel} tone={TASK_TONES[task.status]} />;
  if (task.overdue) return <StatusPill label="Overdue" tone="danger" />;
  if (task.status === 'blocked') return <StatusPill label={task.statusLabel} tone="khaki" />;
  return <StatusPill label={task.priorityLabel} tone={PRIORITY_TONES[task.priority]} />;
}

export function TaskRows({ items, onOpen, empty, paged = false }: { items: TaskRowData[]; onOpen: (id: string) => void; empty: string; paged?: boolean }) {
  const wide = useWideLayout();
  const pager = usePagination(items, items.map((task) => task.id).join(','));
  if (items.length === 0) return <Text style={partStyles.muted}>{empty}</Text>;
  if (wide) {
    // The website: a table of task, due date, owner and where it stands, as in the design.
    const table = (
      <DataTable
        embedded
        rows={paged ? pager.items : items}
        rowKey={(task) => task.id}
        onRowPress={(task) => onOpen(task.id)}
        rowLabel={(task) => `${task.title}, ${dueText(task)}`}
        isMuted={(task) => task.status === 'cancelled'}
        columns={[
          { key: 'task', title: 'Task', flex: 2.2, render: (task) => <Text style={[partStyles.strong, task.status === 'cancelled' && partStyles.struck]}>{task.title}</Text> },
          { key: 'due', title: 'Due', flex: 1.2, render: (task) => <Text style={[partStyles.cell, task.overdue && partStyles.overdue]}>{dueText(task)}</Text> },
          { key: 'owner', title: 'Owner', flex: 1.2, render: (task) => task.assignee ?? '—' },
          {
            key: 'priority',
            title: 'Priority',
            flex: 1.4,
            render: (task) => (
              <View style={partStyles.rowStart}>
                <TaskChip task={task} />
              </View>
            ),
          },
        ]}
        rowActions={(task) => <IconButton icon="dots-horizontal" size={20} iconColor={supporting.mutedText} onPress={() => onOpen(task.id)} accessibilityLabel={`Actions for ${task.title}`} style={partStyles.menuButton} />}
      />
    );
    if (!paged) return table;
    return (
      <View style={partStyles.table}>
        {table}
        <Pagination pager={pager} noun="tasks" />
      </View>
    );
  }
  return (
    <>
      {items.map((task, index) => (
        <View key={task.id}>
          {index > 0 ? <Divider /> : null}
          <List.Item
            title={task.title}
            titleStyle={task.status === 'cancelled' ? partStyles.struck : undefined}
            description={[task.overdue ? `Overdue, due ${formatDate(task.dueOn ?? '')}` : task.dueToday ? 'Due today' : task.dueOn ? `Due ${formatDate(task.dueOn)}` : null, task.assignee]
              .filter(Boolean)
              .join(' · ')}
            descriptionStyle={task.overdue ? partStyles.overdue : undefined}
            onPress={() => onOpen(task.id)}
            right={() => (
              <View style={partStyles.rowEnd}>
                {task.priority === 'urgent' || task.priority === 'high' ? <StatusPill label={task.priorityLabel} tone={PRIORITY_TONES[task.priority]} /> : null}
                {task.status !== 'not_started' ? <StatusPill label={task.statusLabel} tone={TASK_TONES[task.status]} /> : null}
              </View>
            )}
          />
        </View>
      ))}
    </>
  );
}

export type GoalCardData = { id: string; title: string; status: GoalStatus; statusLabel: string; summary: string; ratio: number | null; targetOn: string | null };

export function GoalCards({ items, onOpen }: { items: GoalCardData[]; onOpen: (id: string) => void }) {
  return (
    <>
      {items.map((goal, index) => (
        <View key={goal.id}>
          {index > 0 ? <Divider /> : null}
          <List.Item
            title={goal.title}
            description={[goal.summary, goal.targetOn ? `by ${formatDate(goal.targetOn)}` : null].filter(Boolean).join(' · ')}
            descriptionNumberOfLines={2}
            onPress={() => onOpen(goal.id)}
            right={() => (goal.status !== 'active' ? <StatusPill label={goal.statusLabel} tone={GOAL_TONES[goal.status]} /> : null)}
          />
          {goal.ratio !== null ? <BarRow label="" ratio={goal.ratio} value="" /> : null}
        </View>
      ))}
    </>
  );
}

// A moment in the device's own clock, for reminders, comments and history.
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(toIsoDate(date))}, ${hours}:${minutes}`;
}

export const partStyles = StyleSheet.create({
  table: { gap: spacing.md },
  menuButton: { margin: 0 },
  muted: { color: supporting.mutedText, fontSize: 12, padding: spacing.xs },
  overdue: { color: supporting.error },
  struck: { textDecorationLine: 'line-through', color: supporting.mutedText },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rowStart: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  cell: { fontSize: 14.5, color: supporting.ink },
  strong: { fontSize: 14.5, fontWeight: '600', color: palette.deepTeal },
});
