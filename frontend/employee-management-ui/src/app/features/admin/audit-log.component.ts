import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ApiService } from '../../core/api.service';
import { AuditLog } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { ResponsiveService } from '../../core/responsive.service';

@Component({
  selector: 'app-audit-log',
  imports: [DatePipe, MatCardModule, MatTableModule, MatPaginatorModule, MatProgressBarModule],
  template: `
    <div class="page-header"><div><h1>Audit log</h1><p>Sensitive actions, newest first.</p></div></div>
    <mat-card class="table-card">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      @if (responsive.isMobile()) {
        @for (r of rows(); track r.id) {
          <article class="entry">
            <div class="entry-top"><span class="pill" [class]="'pill ' + actionClass(r.action)">{{ r.action }}</span><span class="muted">{{ r.createdAtUtc | date: 'MMM d, HH:mm' }}</span></div>
            <div class="muted">{{ r.entityName }} · {{ r.ipAddress }}</div>
            @if (r.newValues ?? r.oldValues; as changes) { <code>{{ changes }}</code> }
          </article>
        } @empty { <p class="empty">No audit entries.</p> }
      } @else {
      <div class="table-wrap">
        <table mat-table [dataSource]="rows()">
          <ng-container matColumnDef="when"><th mat-header-cell *matHeaderCellDef>When</th><td mat-cell *matCellDef="let r">{{ r.createdAtUtc | date: 'medium' }}</td></ng-container>
          <ng-container matColumnDef="action"><th mat-header-cell *matHeaderCellDef>Action</th><td mat-cell *matCellDef="let r"><span class="pill" [class]="'pill ' + actionClass(r.action)">{{ r.action }}</span></td></ng-container>
          <ng-container matColumnDef="entity"><th mat-header-cell *matHeaderCellDef>Entity</th><td mat-cell *matCellDef="let r">{{ r.entityName }}</td></ng-container>
          <ng-container matColumnDef="ip"><th mat-header-cell *matHeaderCellDef>IP address</th><td mat-cell *matCellDef="let r" class="muted">{{ r.ipAddress }}</td></ng-container>
          <ng-container matColumnDef="changes"><th mat-header-cell *matHeaderCellDef>Changes</th>
            <td mat-cell *matCellDef="let r"><code>{{ r.newValues ?? r.oldValues }}</code></td></ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr><tr mat-row *matRowDef="let row; columns: columns"></tr>
          <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="columns.length">No audit entries.</td></tr>
        </table>
      </div>
      }
      <mat-paginator [length]="total()" [pageSize]="pageSize" [pageIndex]="page - 1" [pageSizeOptions]="[10, 20, 50]" (page)="onPage($event)" />
    </mat-card>`,
  styles: `
    .mat-column-ip { white-space: nowrap; }
    th.mat-column-ip { white-space: nowrap; }
    .entry { padding: 14px 16px; border-bottom: 1px solid var(--app-border); font-size: .84rem; }
    .entry-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
    .entry code { min-width: 0; margin-bottom: 0; }
    code { display: block; margin: 8px 0; padding: 8px 10px; border-radius: 8px; background: #f8fafc; border: 1px solid var(--app-border);
      font-size: .74rem; line-height: 1.55; word-break: break-all; min-width: 260px; }`
})
export class AuditLogComponent {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  protected readonly responsive = inject(ResponsiveService);
  protected readonly columns = ['when', 'action', 'entity', 'ip', 'changes'];
  protected readonly rows = signal<AuditLog[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected page = 1;
  protected pageSize = 20;

  protected actionClass(action: string): string {
    if (/Deleted|Deactivated/.test(action)) return 'pill-danger';
    if (/Created|Added|Activated/.test(action)) return 'pill-success';
    return 'pill-primary';
  }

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
