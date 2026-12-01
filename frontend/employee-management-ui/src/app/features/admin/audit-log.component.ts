import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ApiService } from '../../core/api.service';
import { AuditLog } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

@Component({
  selector: 'app-audit-log',
  imports: [DatePipe, MatTableModule, MatPaginatorModule, MatProgressBarModule],
  template: `
    <h1>Audit log</h1>
    @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
    <div class="table-wrap">
      <table mat-table [dataSource]="rows()">
        <ng-container matColumnDef="when"><th mat-header-cell *matHeaderCellDef>When</th><td mat-cell *matCellDef="let r">{{ r.createdAtUtc | date: 'medium' }}</td></ng-container>
        <ng-container matColumnDef="action"><th mat-header-cell *matHeaderCellDef>Action</th><td mat-cell *matCellDef="let r">{{ r.action }}</td></ng-container>
        <ng-container matColumnDef="entity"><th mat-header-cell *matHeaderCellDef>Entity</th><td mat-cell *matCellDef="let r">{{ r.entityName }}</td></ng-container>
        <ng-container matColumnDef="ip"><th mat-header-cell *matHeaderCellDef>IP</th><td mat-cell *matCellDef="let r">{{ r.ipAddress }}</td></ng-container>
        <ng-container matColumnDef="changes"><th mat-header-cell *matHeaderCellDef>Changes</th>
          <td mat-cell *matCellDef="let r"><code>{{ r.newValues ?? r.oldValues }}</code></td></ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
        <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="columns.length">No audit entries.</td></tr>
      </table>
    </div>
    <mat-paginator [length]="total()" [pageSize]="pageSize" [pageIndex]="page - 1" [pageSizeOptions]="[10, 20, 50]" (page)="onPage($event)" />`,
  styles: `.table-wrap { overflow-x: auto; } table { width: 100%; } code { font-size: .78rem; word-break: break-all; }`
})
export class AuditLogComponent {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  protected readonly columns = ['when', 'action', 'entity', 'ip', 'changes'];
  protected readonly rows = signal<AuditLog[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected page = 1;
  protected pageSize = 20;

  constructor() { this.load(); }

  protected onPage(e: PageEvent): void { this.page = e.pageIndex + 1; this.pageSize = e.pageSize; this.load(); }

  private load(): void {
    this.loading.set(true);
    this.api.auditLogs(this.page, this.pageSize).subscribe({
      next: r => { this.rows.set(r.items); this.total.set(r.totalCount); this.loading.set(false); },
      error: e => { this.loading.set(false); this.notify.error(e); }
    });
  }
}
