import { Injectable, inject, signal, computed } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import { Task, CreateTaskPayload, UpdateTaskPayload, TaskStats, TaskStatus } from '../models/task.model';
import { environment } from '../../../environments/environment';

/**
 * Manages CRUD operations and optional real-time sync for the `tasks` table.
 * State is exposed via Angular Signals so components react automatically.
 */
@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly supabase = inject(SupabaseService);
  private readonly auth = inject(AuthService);

  private readonly _tasks = signal<Task[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private realtimeChannel: RealtimeChannel | null = null;

  /** All tasks for the authenticated user. */
  readonly tasks = this._tasks.asReadonly();

  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  /** Derived aggregated counts for the dashboard. */
  readonly stats = computed<TaskStats>(() => {
    const all = this._tasks();
    return {
      total: all.length,
      todo: all.filter(t => t.status === 'todo').length,
      inProgress: all.filter(t => t.status === 'in_progress').length,
      done: all.filter(t => t.status === 'done').length,
    };
  });

  /** The three most recently updated tasks. */
  readonly recentTasks = computed(() =>
    [...this._tasks()]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 5)
  );

  // ---------------------------------------------------------------------------
  // Data Fetching
  // ---------------------------------------------------------------------------

  async loadTasks(): Promise<void> {
    this._loading.set(true);
    this._error.set(null);

    const { data, error } = await this.supabase.client
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      this._error.set(error.message);
    } else {
      this._tasks.set(data ?? []);
    }

    this._loading.set(false);
  }

  // ---------------------------------------------------------------------------
  // CRUD
  // ---------------------------------------------------------------------------

  async createTask(payload: CreateTaskPayload): Promise<string | null> {
    const userId = this.auth.user()?.id;
    if (!userId) return 'Not authenticated';

    const { data, error } = await this.supabase.client
      .from('tasks')
      .insert({ ...payload, user_id: userId })
      .select()
      .single();

    if (error) return error.message;

    this._tasks.update(tasks => [data, ...tasks]);
    return null;
  }

  async updateTask(id: string, payload: UpdateTaskPayload): Promise<string | null> {
    const { data, error } = await this.supabase.client
      .from('tasks')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) return error.message;

    this._tasks.update(tasks => tasks.map(t => (t.id === id ? data : t)));
    return null;
  }

  async deleteTask(id: string): Promise<string | null> {
    const { error } = await this.supabase.client.from('tasks').delete().eq('id', id);

    if (error) return error.message;

    this._tasks.update(tasks => tasks.filter(t => t.id !== id));
    return null;
  }

  async updateStatus(id: string, status: TaskStatus): Promise<string | null> {
    return this.updateTask(id, { status });
  }

  // ---------------------------------------------------------------------------
  // Real-time Subscription
  // ---------------------------------------------------------------------------

  /** Subscribe to Postgres changes so the UI updates without manual refresh. */
  subscribeToRealtime(): void {
    if (!environment.enableRealtime || this.realtimeChannel) return;

    this.realtimeChannel = this.supabase.client
      .channel('tasks-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks' }, payload => {
        const incoming = payload.new as Task;
        // Skip if already present from the optimistic update in createTask()
        this._tasks.update(tasks =>
          tasks.some(t => t.id === incoming.id) ? tasks : [incoming, ...tasks]
        );
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tasks' }, payload => {
        this._tasks.update(tasks =>
          tasks.map(t => (t.id === (payload.new as Task).id ? (payload.new as Task) : t))
        );
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'tasks' }, payload => {
        this._tasks.update(tasks => tasks.filter(t => t.id !== (payload.old as Task).id));
      })
      .subscribe();
  }

  unsubscribeFromRealtime(): void {
    if (this.realtimeChannel) {
      this.supabase.client.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
    }
  }
}
