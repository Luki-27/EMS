import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { BusinessTimePipe, DurationPipe, toIsoDate } from '../../core/format';
import { Attendance, EmployeeListItem, WeeklySummary } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { ResponsiveService } from '../../core/responsive.service';

@Component({
  selector: 'app-admin-attendance',
  imports: [ReactiveFormsModule, MatTabsModule, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatCardModule, MatProgressBarModule, DurationPipe, BusinessTimePipe],
  template: `
    <h1>Attendance</h1>
    <mat-tab-group animationDuration="0">
      <mat-tab label="Daily records">
        <form [formGroup]="filters" class="filters" (ngSubmit)="applyFilters()">
          <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>From</mat-label><input matInput type="date" formControlName="from" /></mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>To</mat-label><input matInput type="date" formControlName="to" /></mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Employee</mat-label>
            <mat-select formControlName="employeeId"><mat-option value="">All employees</mat-option>
              @for (emp of employees(); track emp.id) { <mat-option [value]="emp.id">{{ emp.firstName }} {{ emp.lastName }}</mat-option> }
            </mat-select></mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Status</mat-label>
            <mat-select formControlName="status"><mat-option value="">Any</mat-option><mat-option value="Present">Present</mat-option>
              <mat-option value="Late">Late</mat-option><mat-option value="MissingCheckOut">Missing check-out</mat-option></mat-select></mat-form-field>
          <button mat-flat-button color="primary" type="submit"><mat-icon>filter_alt</mat-icon> Apply</button>
          <button mat-stroked-button type="button" (click)="export()"><mat-icon>download</mat-icon> Export CSV</button>
        </form>
        @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
        @if (responsive.isMobile()) {
          <div class="cards">
            @for (r of rows(); track r.id) {
              <mat-card class="rec"><strong>{{ r.employeeName }}</strong>
                <div class="muted">{{ r.attendanceDate }} · {{ r.checkInAtUtc | businessTime: tz() }} → {{ r.checkOutAtUtc | businessTime: tz() }}</div>
                <div>{{ r.workedMinutes | duration }} · {{ statusLabel(r) }}</div></mat-card>
            } @empty { <p class="muted">No records.</p> }
          </div>
        } @else {
          <div class="table-wrap">
            <table mat-table [dataSource]="rows()">
              <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th><td mat-cell *matCellDef="let r">{{ r.attendanceDate }}</td></ng-container>
              <ng-container matColumnDef="employee"><th mat-header-cell *matHeaderCellDef>Employee</th><td mat-cell *matCellDef="let r">{{ r.employeeName }}</td></ng-container>
              <ng-container matColumnDef="in"><th mat-header-cell *matHeaderCellDef>Check-in</th><td mat-cell *matCellDef="let r">{{ r.checkInAtUtc | businessTime: tz() }}</td></ng-container>
              <ng-container matColumnDef="out"><th mat-header-cell *matHeaderCellDef>Check-out</th><td mat-cell *matCellDef="let r">{{ r.checkOutAtUtc | businessTime: tz() }}</td></ng-container>
              <ng-container matColumnDef="worked"><th mat-header-cell *matHeaderCellDef>Worked</th><td mat-cell *matCellDef="let r">{{ r.workedMinutes | duration }}</td></ng-container>
              <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th><td mat-cell *matCellDef="let r" [class.warn]="r.status === 'Late' || r.isMissingCheckOut">{{ statusLabel(r) }}</td></ng-container>
              <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
              <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="columns.length">No records.</td></tr>
            </table>
          </div>
        }
        <mat-paginator [length]="total()" [pageSize]="pageSize" [pageIndex]="page - 1" [pageSizeOptions]="[10, 20, 50]" (page)="onPage($event)" />
      </mat-tab>

      <mat-tab label="Weekly summary">
        <div class="filters">
          <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Any date in the week</mat-label>
            <input matInput type="date" [value]="weekOf()" (change)="weekOf.set($any($event.target).value); loadWeek()" /></mat-form-field>
          @if (week(); as w) { <span class="muted">Week {{ w.weekStart }} → {{ w.weekEnd }}</span> }
        </div>
        <div class="table-wrap">
          <table mat-table [dataSource]="week()?.rows ?? []">
            <ng-container matColumnDef="employeeName"><th mat-header-cell *matHeaderCellDef>Employee</th><td mat-cell *matCellDef="let r">{{ r.employeeName }}</td></ng-container>
            <ng-container matColumnDef="daysAttended"><th mat-header-cell *matHeaderCellDef>Days</th><td mat-cell *matCellDef="let r">{{ r.daysAttended }}</td></ng-container>
            <ng-container matColumnDef="lateDays"><th mat-header-cell *matHeaderCellDef>Late</th><td mat-cell *matCellDef="let r">{{ r.lateDays }}</td></ng-container>
            <ng-container matColumnDef="missingCheckOuts"><th mat-header-cell *matHeaderCellDef>Missing check-outs</th><td mat-cell *matCellDef="let r">{{ r.missingCheckOuts }}</td></ng-container>
            <ng-container matColumnDef="totalMinutes"><th mat-header-cell *matHeaderCellDef>Total hours</th><td mat-cell *matCellDef="let r">{{ r.totalMinutes | duration }}</td></ng-container>
            <tr mat-header-row *matHeaderRowDef="weekColumns"></tr><tr mat-row *matRowDef="let row; columns: weekColumns"></tr>
            <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="weekColumns.length">No attendance this week.</td></tr>
          </table>
        </div>
      </mat-tab>
    </mat-tab-group>`,
  styles: `
    .filters { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; padding: 16px 0; }
    .table-wrap { overflow-x: auto; } table { width: 100%; }
    .cards { display: grid; gap: 10px; } .rec { padding: 12px; }
    .muted { color: #64748b; } .warn { color: #9a6700; font-weight: 600; }`
})
export class AdminAttendanceComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  protected readonly responsive = inject(ResponsiveService);
  protected readonly tz = inject(AuthService).timeZone;

  protected readonly columns = ['date', 'employee', 'in', 'out', 'worked', 'status'];
  protected readonly weekColumns = ['employeeName', 'daysAttended', 'lateDays', 'missingCheckOuts', 'totalMinutes'];
  protected readonly filters = inject(FormBuilder).nonNullable.group({ from: toIsoDate(new Date()), to: toIsoDate(new Date()), employeeId: '', status: '' });
  protected readonly employees = signal<EmployeeListItem[]>([]);
  protected readonly rows = signal<Attendance[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly week = signal<WeeklySummary | null>(null);
  protected readonly weekOf = signal(toIsoDate(new Date()));
  protected page = 1;
  protected pageSize = 20;

  ngOnInit(): void {
    this.api.employees({ page: 1, pageSize: 100, sortBy: 'firstName' }).subscribe(r => this.employees.set(r.items));
    this.load();
    this.loadWeek();
  }

  protected statusLabel(r: Attendance): string { return r.isMissingCheckOut ? 'Missing check-out' : r.status; }
  protected applyFilters(): void { this.page = 1; this.load(); }
  protected onPage(e: PageEvent): void { this.page = e.pageIndex + 1; this.pageSize = e.pageSize; this.load(); }

  private load(): void {
    this.loading.set(true);
    this.api.history({ ...this.filters.getRawValue(), page: this.page, pageSize: this.pageSize }).subscribe({
      next: r => { this.rows.set(r.items); this.total.set(r.totalCount); this.loading.set(false); },
      error: e => { this.loading.set(false); this.notify.error(e); }
    });
  }

  protected loadWeek(): void {
    this.api.weeklySummary(this.weekOf()).subscribe({ next: w => this.week.set(w), error: e => this.notify.error(e) });
  }

  protected export(): void {
    this.api.exportAttendance(this.filters.getRawValue()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `attendance-${toIsoDate(new Date())}.csv`; a.click();
        URL.revokeObjectURL(url);
      },
      error: e => this.notify.error(e)
    });
  }
}
