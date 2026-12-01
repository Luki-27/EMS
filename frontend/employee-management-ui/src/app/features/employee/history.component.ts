import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { BusinessTimePipe, DurationPipe } from '../../core/format';
import { Attendance } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { ResponsiveService } from '../../core/responsive.service';

@Component({
  selector: 'app-history',
  imports: [MatTableModule, MatPaginatorModule, MatCardModule, MatProgressBarModule, DurationPipe, BusinessTimePipe],
  template: `
    <div class="page-header"><div><h1>Attendance history</h1><p>All of your attendance records.</p></div></div>
    <mat-card class="table-card">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      @if (responsive.isMobile()) {
        <div>
          @for (r of rows(); track r.id) {
            <article class="rec">
              <div class="rec-top"><strong>{{ r.attendanceDate }}</strong><span class="pill" [class]="'pill ' + statusClass(r)">{{ r.isMissingCheckOut ? 'Missing check-out' : r.status }}</span></div>
              <div class="muted meta">{{ r.checkInAtUtc | businessTime: tz() }} → {{ r.checkOutAtUtc | businessTime: tz() }} · {{ r.workedMinutes | duration }}</div>
            </article>
          } @empty { <p class="empty">No records yet.</p> }
        </div>
      } @else {
        <div class="table-wrap">
          <table mat-table [dataSource]="rows()">
            <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th><td mat-cell *matCellDef="let r"><strong>{{ r.attendanceDate }}</strong></td></ng-container>
            <ng-container matColumnDef="in"><th mat-header-cell *matHeaderCellDef>Check-in</th><td mat-cell *matCellDef="let r">{{ r.checkInAtUtc | businessTime: tz() }}</td></ng-container>
            <ng-container matColumnDef="out"><th mat-header-cell *matHeaderCellDef>Check-out</th><td mat-cell *matCellDef="let r">{{ r.checkOutAtUtc | businessTime: tz() }}</td></ng-container>
            <ng-container matColumnDef="worked"><th mat-header-cell *matHeaderCellDef>Worked</th><td mat-cell *matCellDef="let r">{{ r.workedMinutes | duration }}</td></ng-container>
            <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let r"><span class="pill" [class]="'pill ' + statusClass(r)">{{ r.isMissingCheckOut ? 'Missing check-out' : r.status }}</span></td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
            <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="columns.length">No records yet.</td></tr>
          </table>
        </div>
      }
      <mat-paginator [length]="total()" [pageSize]="pageSize" [pageIndex]="page - 1" [pageSizeOptions]="[10, 20, 50]" (page)="onPage($event)" />
    </mat-card>`,
  styles: `
    .rec { padding: 14px 16px; border-bottom: 1px solid var(--app-border); }
    .rec-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .meta { margin-top: 8px; font-size: .84rem; }`
})
export class HistoryComponent {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  protected readonly responsive = inject(ResponsiveService);
  protected readonly tz = inject(AuthService).timeZone;
  protected readonly columns = ['date', 'in', 'out', 'worked', 'status'];
  protected readonly rows = signal<Attendance[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected page = 1;
  protected pageSize = 20;

  protected statusClass(r: Attendance): string { return r.isMissingCheckOut ? 'pill-danger' : r.status === 'Late' ? 'pill-warn' : 'pill-success'; }

  constructor() { this.load(); }

  protected onPage(e: PageEvent): void { this.page = e.pageIndex + 1; this.pageSize = e.pageSize; this.load(); }

  private load(): void {
    this.loading.set(true);
    this.api.history({ page: this.page, pageSize: this.pageSize }).subscribe({
      next: r => { this.rows.set(r.items); this.total.set(r.totalCount); this.loading.set(false); },
      error: e => { this.loading.set(false); this.notify.error(e); }
    });
  }
}
