import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ApiService } from '../../core/api.service';
import { Dashboard } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

@Component({
  selector: 'app-dashboard',
  imports: [MatCardModule, MatIconModule, MatProgressBarModule],
  template: `
    <h1>Dashboard</h1>
    @if (!data()) { <mat-progress-bar mode="indeterminate" /> }
    <div class="stats">
      @for (s of stats(); track s.label) {
        <mat-card class="stat">
          <mat-icon [class]="s.tone">{{ s.icon }}</mat-icon>
          <div class="value">{{ s.value }}</div>
          <div class="label">{{ s.label }}</div>
        </mat-card>
      } @empty {
        @for (i of [1,2,3,4,5,6]; track i) { <mat-card class="stat skeleton"></mat-card> }
      }
    </div>`,
  styles: `
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 16px; }
    .stat { padding: 18px; text-align: center; }
    .stat.skeleton { height: 120px; animation: pulse 1.2s infinite ease-in-out; background: #e3ebf0; }
    .value { font-size: 2rem; font-weight: 700; }
    .label { color: #64748b; }
    .ok { color: #087f5b; } .warn { color: #9a6700; } .info { color: #0066a1; }
    @keyframes pulse { 50% { opacity: .5; } }`
})
export class DashboardComponent {
  private readonly notify = inject(NotifyService);
  protected readonly data = signal<Dashboard | null>(null);
  protected readonly stats = () => {
    const d = this.data();
    return d ? [
      { label: 'Active employees', value: d.activeEmployees, icon: 'groups', tone: 'info' },
      { label: 'Checked in today', value: d.checkedInToday, icon: 'how_to_reg', tone: 'ok' },
      { label: 'Not checked in', value: d.notCheckedIn, icon: 'person_off', tone: 'warn' },
      { label: 'Late arrivals today', value: d.lateToday, icon: 'alarm', tone: 'warn' },
      { label: 'Records this week', value: d.recordsThisWeek, icon: 'event_note', tone: 'info' },
      { label: 'Avg weekly hours', value: d.averageWeeklyHours, icon: 'timelapse', tone: 'info' }
    ] : [];
  };

  constructor() {
    inject(ApiService).dashboard().subscribe({ next: d => this.data.set(d), error: e => this.notify.error(e) });
  }
}
