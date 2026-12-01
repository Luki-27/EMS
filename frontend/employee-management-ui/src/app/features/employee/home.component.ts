import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { BusinessTimePipe, DurationPipe, toIsoDate } from '../../core/format';
import { MyWeek, TodayAttendance } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

@Component({
  selector: 'app-home',
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTableModule, MatProgressBarModule, DurationPipe, BusinessTimePipe],
  template: `
    <h1>Hello, {{ auth.user()?.fullName }}</h1>
    @if (!today()) { <mat-progress-bar mode="indeterminate" /> }
    @if (today(); as t) {
      <mat-card class="status">
        <mat-card-content>
          <div class="clock">{{ clock() }}</div>
          <div class="muted">{{ t.businessDate }} · {{ t.timeZone }} · check-in window {{ t.windowStart }}–{{ t.windowEnd }}</div>
          @if (t.record; as r) {
            <p class="state ok"><mat-icon>check_circle</mat-icon>
              Checked in at {{ r.checkInAtUtc | businessTime: t.timeZone }}{{ r.status === 'Late' ? ' (late)' : '' }}
              @if (r.checkOutAtUtc) { · checked out at {{ r.checkOutAtUtc | businessTime: t.timeZone }} ({{ r.workedMinutes | duration }}) }
            </p>
          } @else { <p class="state"><mat-icon>schedule</mat-icon> You have not checked in today.</p> }
          <div class="buttons">
            <button mat-flat-button color="primary" [disabled]="busy() || !!t.record" (click)="checkIn()"><mat-icon>login</mat-icon> Check in</button>
            <button mat-stroked-button [disabled]="busy() || !t.record || !!t.record.checkOutAtUtc" (click)="checkOut()"><mat-icon>logout</mat-icon> Check out</button>
          </div>
        </mat-card-content>
      </mat-card>
    }

    <h2>This week</h2>
    @if (week(); as w) {
      <p class="muted">{{ w.weekStart }} → {{ w.weekEnd }} · Total <strong>{{ w.totalMinutes | duration }}</strong></p>
      <div class="table-wrap">
        <table mat-table [dataSource]="w.days">
          <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th><td mat-cell *matCellDef="let r">{{ r.attendanceDate }}</td></ng-container>
          <ng-container matColumnDef="in"><th mat-header-cell *matHeaderCellDef>In</th><td mat-cell *matCellDef="let r">{{ r.checkInAtUtc | businessTime: auth.timeZone() }}</td></ng-container>
          <ng-container matColumnDef="out"><th mat-header-cell *matHeaderCellDef>Out</th><td mat-cell *matCellDef="let r">{{ r.checkOutAtUtc | businessTime: auth.timeZone() }}</td></ng-container>
          <ng-container matColumnDef="worked"><th mat-header-cell *matHeaderCellDef>Worked</th><td mat-cell *matCellDef="let r">{{ r.workedMinutes | duration }}</td></ng-container>
          <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let r">{{ r.isMissingCheckOut ? 'Missing check-out' : r.status }}</td></ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
          <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="columns.length">No attendance yet this week.</td></tr>
        </table>
      </div>
    }`,
  styles: `
    .status { max-width: 640px; } .clock { font-size: 2.6rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .muted { color: #64748b; } .state { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .ok { color: #087f5b; }
    .buttons { display: flex; gap: 12px; flex-wrap: wrap; } .buttons button { min-height: 48px; min-width: 140px; }
    .table-wrap { overflow-x: auto; } table { width: 100%; }`
})
export class HomeComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly columns = ['date', 'in', 'out', 'worked', 'status'];
  protected readonly today = signal<TodayAttendance | null>(null);
  protected readonly week = signal<MyWeek | null>(null);
  protected readonly clock = signal('--:--:--');
  protected readonly busy = signal(false);
  private offsetMs = 0; // server time minus browser time, so the displayed clock follows the server

  ngOnInit(): void {
    this.reload();
    const timer = setInterval(() => this.tick(), 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  protected checkIn(): void { this.act(this.api.checkIn(), 'Checked in successfully.'); }
  protected checkOut(): void { this.act(this.api.checkOut(), 'Checked out. Have a good evening!'); }

  private act(request: ReturnType<ApiService['checkIn']>, success: string): void {
    this.busy.set(true);
    request.subscribe({
      next: () => { this.notify.success(success); this.busy.set(false); this.reload(); },
      error: err => { this.busy.set(false); this.notify.error(err); this.reload(); }
    });
  }

  private reload(): void {
    this.api.today().subscribe({
      next: t => {
        this.today.set(t);
        const [h, m, s] = t.serverTime.split(':').map(Number);
        const now = new Date();
        this.offsetMs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, s).getTime() - now.getTime();
        this.tick();
      },
      error: e => this.notify.error(e)
    });
    this.api.myWeek(toIsoDate(new Date())).subscribe({ next: w => this.week.set(w), error: e => this.notify.error(e) });
  }

  private tick(): void {
    this.clock.set(new Date(Date.now() + this.offsetMs).toLocaleTimeString('en-GB', { hour12: false }));
  }
}
