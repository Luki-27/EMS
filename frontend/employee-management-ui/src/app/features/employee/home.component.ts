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
import { ResponsiveService } from '../../core/responsive.service';

@Component({
  selector: 'app-home',
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTableModule, MatProgressBarModule, DurationPipe, BusinessTimePipe],
  template: `
    <div class="page-header"><div><h1>Hello, {{ auth.user()?.fullName }}</h1><p>Here is your attendance for today and this week.</p></div></div>
    @if (!today()) { <mat-progress-bar mode="indeterminate" /> }
    @if (today(); as t) {
      <div class="top-grid">
        <section class="hero">
          <div class="hero-meta"><span>{{ t.businessDate }} · {{ t.timeZone }}</span><span class="window"><mat-icon>schedule</mat-icon> Check-in {{ t.windowStart }}–{{ t.windowEnd }}</span></div>
          <div class="clock">{{ clock() }}</div>
          @if (t.record; as r) {
            <p class="state"><mat-icon>check_circle</mat-icon>
              <span>Checked in at {{ r.checkInAtUtc | businessTime: t.timeZone }}{{ r.status === 'Late' ? ' (late)' : '' }}
              @if (r.checkOutAtUtc) { · checked out at {{ r.checkOutAtUtc | businessTime: t.timeZone }} ({{ r.workedMinutes | duration }}) }</span>
            </p>
          } @else { <p class="state"><mat-icon>pending</mat-icon><span>You have not checked in today.</span></p> }
          <div class="buttons">
            <button mat-flat-button class="in" [disabled]="busy() || !!t.record" (click)="checkIn()"><mat-icon>login</mat-icon> Check in</button>
            <button mat-stroked-button class="out" [disabled]="busy() || !t.record || !!t.record.checkOutAtUtc" (click)="checkOut()"><mat-icon>logout</mat-icon> Check out</button>
          </div>
        </section>
        @if (week(); as w) {
          <div class="summary">
            <mat-card><span class="label">Hours this week</span><strong>{{ w.totalMinutes | duration }}</strong></mat-card>
            <mat-card><span class="label">Days attended</span><strong>{{ w.days.length }}</strong></mat-card>
            <mat-card><span class="label">Late arrivals</span><strong>{{ lateDays(w) }}</strong></mat-card>
          </div>
        }
      </div>
    }

    @if (week(); as w) {
      <mat-card class="table-card">
        <div class="week-head"><h2>This week</h2><span class="muted">{{ w.weekStart }} → {{ w.weekEnd }}</span></div>
        @if (responsive.isMobile()) {
          @for (r of w.days; track r.id) {
            <article class="day">
              <div class="day-top"><strong>{{ r.attendanceDate }}</strong>
                <span class="pill" [class.pill-danger]="r.isMissingCheckOut" [class.pill-warn]="!r.isMissingCheckOut && r.status === 'Late'" [class.pill-success]="!r.isMissingCheckOut && r.status === 'Present'">{{ r.isMissingCheckOut ? 'Missing check-out' : r.status }}</span></div>
              <div class="muted">{{ r.checkInAtUtc | businessTime: auth.timeZone() }} → {{ r.checkOutAtUtc | businessTime: auth.timeZone() }} · {{ r.workedMinutes | duration }}</div>
            </article>
          } @empty { <p class="empty">No attendance yet this week.</p> }
        } @else {
        <div class="table-wrap">
          <table mat-table [dataSource]="w.days">
            <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th><td mat-cell *matCellDef="let r">{{ r.attendanceDate }}</td></ng-container>
            <ng-container matColumnDef="in"><th mat-header-cell *matHeaderCellDef>In</th><td mat-cell *matCellDef="let r">{{ r.checkInAtUtc | businessTime: auth.timeZone() }}</td></ng-container>
            <ng-container matColumnDef="out"><th mat-header-cell *matHeaderCellDef>Out</th><td mat-cell *matCellDef="let r">{{ r.checkOutAtUtc | businessTime: auth.timeZone() }}</td></ng-container>
            <ng-container matColumnDef="worked"><th mat-header-cell *matHeaderCellDef>Worked</th><td mat-cell *matCellDef="let r">{{ r.workedMinutes | duration }}</td></ng-container>
            <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let r">
              <span class="pill" [class.pill-danger]="r.isMissingCheckOut" [class.pill-warn]="!r.isMissingCheckOut && r.status === 'Late'" [class.pill-success]="!r.isMissingCheckOut && r.status === 'Present'">{{ r.isMissingCheckOut ? 'Missing check-out' : r.status }}</span></td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
            <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="columns.length">No attendance yet this week.</td></tr>
          </table>
        </div>
        }
      </mat-card>
    }`,
  styles: `
    .top-grid { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(220px, 1fr); gap: 16px; margin-bottom: 20px; }
    .hero {
      padding: 24px 28px; border-radius: 18px; color: #fff;
      background: radial-gradient(circle at 90% 10%, rgba(255, 255, 255, .18), transparent 45%), linear-gradient(135deg, #4338ca, #4f46e5 55%, #6366f1);
      box-shadow: 0 12px 28px rgba(79, 70, 229, .28);
    }
    .hero-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: .84rem; color: #e0e7ff; }
    .window { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 99px; background: rgba(255, 255, 255, .14); }
    .window mat-icon { font-size: 15px; width: 15px; height: 15px; }
    .clock { font-size: clamp(2.6rem, 6vw, 3.6rem); font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; margin: 10px 0 2px; }
    .state { display: flex; align-items: flex-start; gap: 8px; margin: 0 0 20px; color: #eef2ff; }
    .state mat-icon { flex: none; font-size: 20px; width: 20px; height: 20px; }
    .buttons { display: flex; gap: 12px; flex-wrap: wrap; }
    .buttons button { height: 46px; min-width: 144px; }
    .in { --mdc-filled-button-container-color: #fff; --mdc-filled-button-label-text-color: #3730a3; }
    .out { --mdc-outlined-button-label-text-color: #fff; --mdc-outlined-button-outline-color: rgba(255, 255, 255, .6); }
    .buttons button:disabled { opacity: .45; --mdc-filled-button-disabled-container-color: rgba(255,255,255,.7); --mdc-filled-button-disabled-label-text-color: #3730a3; --mdc-outlined-button-disabled-label-text-color: #fff; --mdc-outlined-button-disabled-outline-color: rgba(255,255,255,.5); }
    .summary { display: grid; gap: 12px; }
    .summary mat-card { flex-direction: row; justify-content: space-between; align-items: center; padding: 16px 20px; }
    .summary .label { color: var(--app-muted); font-size: .86rem; }
    .summary strong { font-size: 1.35rem; }
    .week-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 18px 20px 14px; }
    .week-head h2 { margin: 0; }
    .day { padding: 12px 20px; border-top: 1px solid var(--app-border); font-size: .86rem; }
    .day-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
    @media (max-width: 860px) { .top-grid { grid-template-columns: 1fr; } .hero { padding: 20px; } }`
})
export class HomeComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly responsive = inject(ResponsiveService);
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

  protected lateDays(week: MyWeek): number { return week.days.filter(d => d.status === 'Late').length; }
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
