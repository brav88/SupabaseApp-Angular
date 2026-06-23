/** Priority levels for a task. */
export type TaskPriority = 'low' | 'medium' | 'high';

/** Status values for a task. */
export type TaskStatus = 'todo' | 'in_progress' | 'done';

/** Mirrors the `tasks` table in Supabase. */
export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

/** Payload for creating a new task (omits server-managed fields). */
export type CreateTaskPayload = Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'due_date'>;

/** Payload for updating an existing task. */
export type UpdateTaskPayload = Partial<CreateTaskPayload>;

/** Aggregated counts used by the dashboard. */
export interface TaskStats {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
}
