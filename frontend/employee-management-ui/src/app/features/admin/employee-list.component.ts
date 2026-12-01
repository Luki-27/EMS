import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { InitialsPipe } from '../../core/format';
import { EmployeeListItem } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { ResponsiveService } from '../../core/responsive.service';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';

@Component({
  selector: 'app-employee-list',
  imports: [ReactiveFormsModule, RouterLink, MatTableModule, MatSortModule, MatPaginatorModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatIconModule, MatCardModule, MatProgressBarModule, InitialsPipe],
  template: `
    <div class="page-header">
      <div><h1>Employees</h1><p>{{ total() }} {{ total() === 1 ? 'person' : 'people' }} matching your filters.</p></div>
      <a mat-flat-button color="primary" routerLink="/admin/employees/new"><mat-icon>add</mat-icon> Add employee</a>
    </div>

    <mat-card class="table-card">
      <div class="filters">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Search</mat-label>
          <mat-icon matPrefix>search</mat-icon>
          <input matInput [formControl]="search" placeholder="Name, number, phone, national ID" />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Status</mat-label>
          <mat-select [formControl]="status">
            <mat-option [value]="null">All</mat-option>
            <mat-option [value]="true">Active</mat-option>
            <mat-option [value]="false">Inactive</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      @if (responsive.isMobile()) {
        <div class="cards">
          @for (e of rows(); track e.id) {
            <article class="emp">
              <div class="top">
                <div class="person"><span class="avatar">{{ e.firstName + ' ' + e.lastName | initials }}</span>
                  <span><strong>{{ e.firstName }} {{ e.lastName }}</strong><small>{{ e.employeeNumber }} · {{ e.role }}</small></span></div>
                <span class="pill" [class.pill-success]="e.isActive" [class.pill-danger]="!e.isActive">{{ e.isActive ? 'Active' : 'Inactive' }}</span>
              </div>
              <div class="muted meta">{{ e.phoneNumber }} · ID {{ e.maskedNationalId }} · Age {{ e.age }}</div>
              <div class="row-actions">
                <a mat-stroked-button [routerLink]="['/admin/employees', e.id]">View</a>
                <a mat-stroked-button [routerLink]="['/admin/employees', e.id, 'edit']">Edit</a>
                <button mat-stroked-button class="text-danger" (click)="remove(e)">Delete</button>
              </div>
            </article>
          } @empty { @if (!loading()) { <p class="empty">No employees found.</p> } }
        </div>
      } @else {
        <div class="table-wrap">
          <table mat-table [dataSource]="rows()" matSort (matSortChange)="onSort($event)" [matSortActive]="sortBy" [matSortDirection]="desc ? 'desc' : 'asc'">
            <ng-container matColumnDef="employeeNumber"><th mat-header-cell *matHeaderCellDef mat-sort-header>No.</th><td mat-cell *matCellDef="let e" class="muted">{{ e.employeeNumber }}</td></ng-container>
            <ng-container matColumnDef="firstName"><th mat-header-cell *matHeaderCellDef mat-sort-header>First name</th>
              <td mat-cell *matCellDef="let e"><div class="person"><span class="avatar">{{ e.firstName + ' ' + e.lastName | initials }}</span><strong>{{ e.firstName }}</strong></div></td></ng-container>
            <ng-container matColumnDef="lastName"><th mat-header-cell *matHeaderCellDef mat-sort-header>Last name</th><td mat-cell *matCellDef="let e"><strong>{{ e.lastName }}</strong></td></ng-container>
            <ng-container matColumnDef="phoneNumber"><th mat-header-cell *matHeaderCellDef>Contact</th>
              <td mat-cell *matCellDef="let e" class="contact"><span>{{ e.phoneNumber }}</span><small>{{ e.email }}</small></td></ng-container>
            <ng-container matColumnDef="nationalId"><th mat-header-cell *matHeaderCellDef>National ID</th><td mat-cell *matCellDef="let e" class="muted">{{ e.maskedNationalId }}</td></ng-container>
            <ng-container matColumnDef="age"><th mat-header-cell *matHeaderCellDef mat-sort-header="dateOfBirth">Age</th><td mat-cell *matCellDef="let e">{{ e.age }}</td></ng-container>
            <ng-container matColumnDef="role"><th mat-header-cell *matHeaderCellDef>Role</th><td mat-cell *matCellDef="let e"><span class="role" [class.admin]="e.role === 'Admin'">{{ e.role }}</span></td></ng-container>
            <ng-container matColumnDef="isActive"><th mat-header-cell *matHeaderCellDef mat-sort-header>Status</th>
              <td mat-cell *matCellDef="let e"><span class="pill" [class.pill-success]="e.isActive" [class.pill-danger]="!e.isActive">{{ e.isActive ? 'Active' : 'Inactive' }}</span></td></ng-container>
            <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="cdk-visually-hidden">Actions</span></th>
              <td mat-cell *matCellDef="let e" class="actions">
                <a mat-icon-button [routerLink]="['/admin/employees', e.id]" aria-label="View"><mat-icon>visibility</mat-icon></a>
                <a mat-icon-button [routerLink]="['/admin/employees', e.id, 'edit']" aria-label="Edit"><mat-icon>edit</mat-icon></a>
                <button mat-icon-button class="text-danger" (click)="remove(e)" aria-label="Delete"><mat-icon>delete</mat-icon></button>
              </td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
            <tr class="mat-row" *matNoDataRow><td class="mat-cell" [attr.colspan]="columns.length">{{ loading() ? 'Loading…' : 'No employees found.' }}</td></tr>
          </table>
        </div>
      }
      <mat-paginator [length]="total()" [pageSize]="pageSize" [pageIndex]="page - 1" [pageSizeOptions]="[5, 10, 25, 50]" (page)="onPage($event)" showFirstLastButtons />
    </mat-card>`,
  styles: `
    .filters { display: flex; gap: 12px; flex-wrap: wrap; padding: 16px; border-bottom: 1px solid var(--app-border); }
    .filters mat-form-field:first-child { flex: 1; min-width: 220px; }
    .filters mat-icon[matPrefix] { margin: 0 8px 0 12px; color: var(--app-muted); }
    th.mat-mdc-header-cell, td.mat-mdc-cell { padding-inline: 10px; }
    .person { gap: 10px; }
    .person .avatar { width: 32px; height: 32px; font-size: .72rem; }
    .contact span, .contact small { display: block; }
    .contact small { color: var(--app-muted); font-size: .76rem; max-width: 190px; overflow: hidden; text-overflow: ellipsis; }
    .role { font-size: .84rem; } .role.admin { color: var(--app-primary); font-weight: 600; }
    .actions { white-space: nowrap; text-align: right; }
    .actions mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .cards { display: grid; }
    .emp { padding: 16px; border-bottom: 1px solid var(--app-border); }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .meta { font-size: .84rem; margin-top: 10px; }
    .row-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }`
})
export class EmployeeListComponent {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  protected readonly responsive = inject(ResponsiveService);

  protected readonly columns = ['employeeNumber', 'firstName', 'lastName', 'phoneNumber', 'nationalId', 'age', 'role', 'isActive', 'actions'];
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly status = new FormControl<boolean | null>(null);
  protected readonly rows = signal<EmployeeListItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected page = 1;
  protected pageSize = 10;
  protected sortBy = 'employeeNumber';
  protected desc = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.search.valueChanges.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(destroyRef)).subscribe(() => this.reset());
    this.status.valueChanges.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.reset());
    this.load();
  }

  protected onSort(s: Sort): void { this.sortBy = s.active; this.desc = s.direction === 'desc'; this.reset(); }
  protected onPage(e: PageEvent): void { this.page = e.pageIndex + 1; this.pageSize = e.pageSize; this.load(); }
  private reset(): void { this.page = 1; this.load(); }

  private load(): void {
    this.loading.set(true);
    this.api.employees({ search: this.search.value.trim(), isActive: this.status.value, sortBy: this.sortBy, descending: this.desc, page: this.page, pageSize: this.pageSize })
      .subscribe({
        next: r => { this.rows.set(r.items); this.total.set(r.totalCount); this.loading.set(false); },
        error: e => { this.loading.set(false); this.notify.error(e); }
      });
  }

  protected remove(e: EmployeeListItem): void {
    this.dialog.open(ConfirmDialogComponent, {
      data: { title: 'Delete employee?', message: `${e.firstName} ${e.lastName} (${e.employeeNumber}) and their login will be permanently deleted. This cannot be undone.`, confirmText: 'Delete', danger: true }
    }).afterClosed().subscribe(ok => {
      if (!ok) return;
      this.api.deleteEmployee(e.id).subscribe({
        next: () => { this.notify.success('Employee deleted.'); this.load(); },
        error: err => this.notify.error(err)
      });
    });
  }
}
