import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDividerModule } from '@angular/material/divider';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { TaskService } from '../../core/services/task.service';
import { StatusLabelPipe } from '../../shared/pipes/status-label.pipe';

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule,
    MatProgressBarModule,
    MatDividerModule,
    DatePipe,
    StatusLabelPipe,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly taskService = inject(TaskService);

  /** Completion percentage for the progress bar. */
  get completionPercent(): number {
    const { total, done } = this.taskService.stats();
    return total === 0 ? 0 : Math.round((done / total) * 100);
  }

  async ngOnInit(): Promise<void> {
    await this.taskService.loadTasks();
    this.taskService.subscribeToRealtime();
  }

  ngOnDestroy(): void {
    this.taskService.unsubscribeFromRealtime();
  }
}
