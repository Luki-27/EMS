import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Dashboard } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, MatButtonModule, MatCardModule, MatIconModule, MatProgressBarModule],
  template: `
    <div class="page-header">
      <div><h1>Dashboard</h1><p>Today's workforce at a glance.</p></div>
      <div class="page-actions">
        <a mat-stroked-button routerLink="/admin/attendance"><mat-icon>event_available</mat-icon> View attendance</a>
        <a mat-flat-button color="primary" routerLink="/admin/employees/new"><mat-icon>person_add</mat-icon> Add employee</a>
      </div>
    </div>
    @if (!data()) { <mat-progress-bar mode="indeterminate" /> }
    <div class="stats">
      @for (s of stats(); track s.label) {
        <mat-card class="stat">
          <span class="icon" [class]="'icon ' + s.tone"><mat-icon>{{ s.icon }}</mat-icon></span>
          <div><div class="label">{{ s.label }}</div><div class="value">{{ s.value }}</div></div>
        </mat-card>
      } @empty {
        @for (i of [1,2,3,4,5,6]; track i) { <mat-card class="stat skeleton"></mat-card> }
      }
    </div>
    @if (data(); as d) {
      <mat-card class="progress">
        <div class="progress-head">
          <div><h2>Today's check-in progress</h2><span class="muted">{{ d.checkedInToday }} of {{ d.activeEmployees }} active employees have checked in</span></div>
          <strong>{{ attendanceRate() }}%</strong>
        </div>
        <mat-progress-bar mode="determinate" [value]="attendanceRate()" aria-label="Share of active employees checked in today" />
      </mat-card>
    }`,
  styles: `
    .stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
    .stat { display: flex; flex-direction: row; align-items: center; gap: 16px; padding: 20px; }
    .stat.skeleton { height: 94px; animation: pulse 1.2s infinite ease-in-out; }
    .icon { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 12px; }
    .label { color: var(--app-muted); font-size: .84rem; font-weight: 500; }
    .value { font-size: 1.9rem; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; }
    .primary { background: var(--app-primary-soft); color: var(--app-primary); }
    .ok { background: var(--app-success-soft); color: var(--app-success); }
    .warn { background: var(--app-warn-soft); color: var(--app-warn); }
    .progress { margin-top: 20px; padding: 20px; }
    .progress-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 14px; }
    .progress-head h2 { margin-bottom: 4px; }
    .progress-head strong { font-size: 1.5rem; }
    mat-progress-bar { --mdc-linear-progress-track-height: 8px; --mdc-linear-progress-active-indicator-height: 8px; --mdc-linear-progress-track-shape: 99px; border-radius: 99px; }
    @keyframes pulse { 50% { opacity: .5; } }`
})
export class DashboardComponent {
  private readonly notify = inject(NotifyService);
  protected readonly data = signal<Dashboard | null>(null);
  protected readonly attendanceRate = () => {
    const d = this.data();
    return d?.activeEmployees ? Math.round((d.checkedInToday / d.activeEmployees) * 100) : 0;
  };
  protected readonly stats = () => {
    const d = this.data();
    return d ? [
      { label: 'Active employees', value: d.activeEmployees, icon: 'groups', tone: 'primary' },
      { label: 'Checked in today', value: d.checkedInToday, icon: 'how_to_reg', tone: 'ok' },
      { label: 'Not checked in', value: d.notCheckedIn, icon: 'person_off', tone: 'warn' },
      { label: 'Late arrivals today', value: d.lateToday, icon: 'alarm', tone: 'warn' },
      { label: 'Records this week', value: d.recordsThisWeek, icon: 'event_note', tone: 'primary' },
      { label: 'Avg weekly hours', value: d.averageWeeklyHours, icon: 'timelapse', tone: 'primary' }
    ] : [];
  };

  constructor() {
    inject(ApiService).dashboard().subscribe({ next: d => this.data.set(d), error: e => this.notify.error(e) });
  }
}
