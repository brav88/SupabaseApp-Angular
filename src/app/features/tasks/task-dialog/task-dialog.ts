import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Task, TaskPriority, TaskStatus } from '../../../core/models/task.model';
import { TaskService } from '../../../core/services/task.service';
import { NotificationService } from '../../../core/services/notification.service';

export interface TaskDialogData {
  task?: Task;
}

@Component({
  selector: 'app-task-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './task-dialog.html',
  styleUrl: './task-dialog.scss',
})
export class TaskDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<TaskDialogComponent>);
  private readonly data = inject<TaskDialogData>(MAT_DIALOG_DATA);
  private readonly taskService = inject(TaskService);
  private readonly notify = inject(NotificationService);

  readonly loading = signal(false);
  readonly isEdit = !!this.data.task;

  readonly priorities: { value: TaskPriority; label: string }[] = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
  ];

  readonly statuses: { value: TaskStatus; label: string }[] = [
    { value: 'todo', label: 'To Do' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'done', label: 'Done' },
  ];

  readonly form = this.fb.nonNullable.group({
    title: [this.data.task?.title ?? '', [Validators.required, Validators.maxLength(120)]],
    description: [this.data.task?.description ?? ''],
    status: [this.data.task?.status ?? 'todo' as TaskStatus, Validators.required],
    priority: [this.data.task?.priority ?? 'medium' as TaskPriority, Validators.required],
    due_date: [this.data.task?.due_date ? new Date(this.data.task.due_date) : null as Date | null],
  });

  async onSave(): Promise<void> {
    if (this.form.invalid) return;
    this.loading.set(true);

    const { due_date, ...rest } = this.form.getRawValue();
    const payload = {
      ...rest,
      due_date: due_date ? (due_date as Date).toISOString() : null,
    };

    let errorMsg: string | null;

    if (this.isEdit) {
      errorMsg = await this.taskService.updateTask(this.data.task!.id, payload);
    } else {
      errorMsg = await this.taskService.createTask(payload);
    }

    if (errorMsg) {
      this.notify.error(errorMsg);
    } else {
      this.notify.success(this.isEdit ? 'Task updated' : 'Task created');
      this.dialogRef.close(true);
    }

    this.loading.set(false);
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}
