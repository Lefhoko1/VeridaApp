import type { Goal, GoalInput, GoalProgress, KpiOption, Milestone, PlanOverview, ProgressEntry, ProgressObservation, Project, ProjectInput, ProjectProgress, Task, TaskInput } from './models';
import type { ActionEdits, FocusInsight, GoalMeasure, LinkTarget, PlanSettings, Suggestion, SuggestionKind, TaskLink } from './assist';
import type { EventInput, EventRuleInput, PlanEvent, PlanReview, RecurringRule, Reminder, ReviewInput, RuleInput, RuleUpdate, ScheduleItem, TaskComment, TaskHistoryEntry } from './schedule';

export interface PlanRepository {
  overview(businessId: string, period: { from: string; to: string }): Promise<PlanOverview>;
  listTasks(businessId: string): Promise<Task[]>;
  getTask(id: string): Promise<Task>;
  // Section 8: a client id makes the create idempotent, so sending it twice makes one task.
  createTask(businessId: string, input: TaskInput, offline?: { clientId: string; recordedAt: string }): Promise<string>;
  // With an expected version, a change made meanwhile on another device is refused, not overwritten.
  updateTask(businessId: string, id: string, input: TaskInput, expectedVersion?: number): Promise<void>;
  listProjects(businessId: string): Promise<Project[]>;
  getProject(id: string): Promise<Project>;
  projectProgress(businessId: string): Promise<ProjectProgress[]>;
  createProject(businessId: string, input: ProjectInput): Promise<string>;
  updateProject(id: string, input: ProjectInput): Promise<void>;
  listGoals(businessId: string): Promise<Goal[]>;
  getGoal(id: string): Promise<Goal>;
  goalProgress(goalId: string): Promise<GoalProgress>;
  createGoal(businessId: string, input: GoalInput, offline?: { clientId: string }): Promise<string>;
  updateGoal(id: string, input: GoalInput): Promise<void>;
  addProgress(businessId: string, goalId: string, entry: ProgressEntry): Promise<void>;
  listProgress(goalId: string): Promise<ProgressObservation[]>;
  listMilestones(goalId: string): Promise<Milestone[]>;
  addMilestone(businessId: string, goalId: string, input: { title: string; dueOn: string | null; sortOrder: number; clientId?: string }): Promise<void>;
  setMilestoneStatus(id: string, status: Milestone['status']): Promise<void>;
  removeMilestone(id: string): Promise<void>;
  kpiOptions(businessId: string): Promise<KpiOption[]>;

  // P1: schedule and repeating tasks.
  schedule(businessId: string, period: { from: string; to: string }): Promise<ScheduleItem[]>;
  generateOccurrences(businessId: string): Promise<number>;
  getRule(id: string): Promise<RecurringRule>;
  createRule(businessId: string, input: RuleInput): Promise<string>;
  createEventRule(businessId: string, input: EventRuleInput): Promise<string>;
  updateRule(id: string, input: RuleUpdate): Promise<void>;
  endRule(id: string): Promise<void>;
  listOccurrences(ruleId: string): Promise<Task[]>;
  listEventOccurrences(ruleId: string): Promise<PlanEvent[]>;
  getEvent(id: string): Promise<PlanEvent>;
  createEvent(businessId: string, input: EventInput, offline?: { clientId: string }): Promise<string>;
  updateEvent(id: string, input: EventInput): Promise<void>;

  // P1: reminders, comments and history.
  listReminders(taskId: string): Promise<Reminder[]>;
  setReminder(taskId: string, on: string, at: string): Promise<void>;
  snoozeReminder(id: string, minutes: number): Promise<void>;
  dismissReminder(id: string): Promise<void>;
  listComments(taskId: string): Promise<TaskComment[]>;
  addComment(businessId: string, taskId: string, body: string): Promise<void>;
  editComment(id: string, body: string): Promise<void>;
  removeComment(id: string): Promise<void>;
  taskHistory(taskId: string): Promise<TaskHistoryEntry[]>;

  // P1: weekly reviews.
  listReviews(businessId: string): Promise<PlanReview[]>;
  getReview(businessId: string, periodStart: string): Promise<PlanReview | null>;
  saveReview(businessId: string, period: { from: string; to: string }, input: ReviewInput): Promise<void>;

  // P2: suggestions from Verida (section 4.6).
  listSuggestions(businessId: string): Promise<Suggestion[]>;
  getSuggestion(id: string): Promise<Suggestion>;
  suggestFromRules(businessId: string, kind: SuggestionKind, goalId: string | null, request: string | null, insight?: FocusInsight | null): Promise<string | null>;
  acceptAction(actionId: string, edits: ActionEdits): Promise<string>;
  dismissAction(actionId: string): Promise<void>;
  dismissSuggestion(id: string): Promise<void>;
  // The suggestion a task came from, if any.
  taskOrigin(taskId: string): Promise<{ suggestionId: string; generatedAt: string; generator: 'ai' | 'rules' } | null>;

  // Settings, links and measures.
  getSettings(businessId: string): Promise<PlanSettings>;
  saveSettings(businessId: string, settings: PlanSettings): Promise<void>;
  // Files attached to a task, as paths in the business's private plan folder.
  setTaskAttachments(taskId: string, paths: string[]): Promise<void>;
  listTaskLinks(taskId: string): Promise<TaskLink[]>;
  addTaskLink(businessId: string, taskId: string, target: LinkTarget): Promise<void>;
  removeTaskLink(id: string): Promise<void>;
  listGoalKpis(goalId: string): Promise<string[]>;
  addGoalKpi(businessId: string, goalId: string, kpiCode: string): Promise<void>;
  removeGoalKpi(goalId: string, kpiCode: string): Promise<void>;
  goalMeasures(goalId: string): Promise<GoalMeasure[]>;
}
