import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { TaskService } from '../../core/services/task.service';
import { NotificationService } from '../../core/services/notification.service';
import { Task, TaskStatus, TaskPriority } from '../../core/models/task.model';
import { StatusLabelPipe } from '../../shared/pipes/status-label.pipe';
import { TaskDialogComponent, TaskDialogData } from './task-dialog/task-dialog';

@Component({
  selector: 'app-tasks',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatChipsModule,
    MatMenuModule,
    MatDividerModule,
    MatProgressBarModule,
    MatTooltipModule,
    DatePipe,
    StatusLabelPipe,
  ],
  templateUrl: './tasks.html',
  styleUrl: './tasks.scss',
})
export class TasksComponent implements OnInit, OnDestroy {
  readonly taskService = inject(TaskService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);

  readonly searchControl = new FormControl('');
  readonly statusFilter = new FormControl<TaskStatus | 'all'>('all');
  readonly priorityFilter = new FormControl<TaskPriority | 'all'>('all');

  private readonly search = toSignal(this.searchControl.valueChanges, { initialValue: '' });
  private readonly statusVal = toSignal(this.statusFilter.valueChanges, { initialValue: 'all' as const });
  private readonly priorityVal = toSignal(this.priorityFilter.valueChanges, { initialValue: 'all' as const });

  /** Filtered tasks derived from service signal + local filter controls. */
  readonly filteredTasks = computed(() => {
    const q = (this.search() ?? '').toLowerCase();
    const status = this.statusVal();
    const priority = this.priorityVal();

    return this.taskService.tasks().filter(t => {
      const matchesSearch = !q || t.title.toLowerCase().includes(q) || (t.description?.toLowerCase().includes(q) ?? false);
      const matchesStatus = status === 'all' || t.status === status;
      const matchesPriority = priority === 'all' || t.priority === priority;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  });

  async ngOnInit(): Promise<void> {
    await this.taskService.loadTasks();
    this.taskService.subscribeToRealtime();
  }

  ngOnDestroy(): void {
    this.taskService.unsubscribeFromRealtime();
  }

  openCreateDialog(): void {
    this.dialog.open(TaskDialogComponent, {
      data: {} satisfies TaskDialogData,
      width: '560px',
    });
  }

  openEditDialog(task: Task): void {
    this.dialog.open(TaskDialogComponent, {
      data: { task } satisfies TaskDialogData,
      width: '560px',
    });
  }

  async deleteTask(task: Task): Promise<void> {
    const err = await this.taskService.deleteTask(task.id);
    if (err) this.notify.error(err);
    else this.notify.success('Task deleted');
  }

  async cycleStatus(task: Task): Promise<void> {
    const next: Record<TaskStatus, TaskStatus> = {
      todo: 'in_progress',
      in_progress: 'done',
      done: 'todo',
    };
    await this.taskService.updateStatus(task.id, next[task.status]);
  }
}
