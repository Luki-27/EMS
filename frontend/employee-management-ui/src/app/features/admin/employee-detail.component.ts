import { DatePipe } from '@angular/common';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { EmployeeDetails } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';
import { SignaturePadComponent } from '../../shared/signature-pad.component';
import { SignatureViewComponent } from '../../shared/signature-view.component';

@Component({
  selector: 'app-employee-detail',
  imports: [DatePipe, RouterLink, ReactiveFormsModule, MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule,
    MatProgressBarModule, SignatureViewComponent, SignaturePadComponent],
  template: `
    @if (!e()) { <mat-progress-bar mode="indeterminate" /> }
    @if (e(); as emp) {
      <div class="head">
        <h1>{{ emp.firstName }} {{ emp.lastName }}</h1>
        <div class="btns">
          <a mat-stroked-button routerLink="/admin/employees"><mat-icon>arrow_back</mat-icon> Back</a>
          <a mat-flat-button color="primary" [routerLink]="['/admin/employees', emp.id, 'edit']"><mat-icon>edit</mat-icon> Edit</a>
          <button mat-stroked-button (click)="toggleStatus(emp)">{{ emp.isActive ? 'Deactivate' : 'Activate' }}</button>
        </div>
      </div>
      <div class="grid">
        <mat-card><mat-card-header><mat-card-title>Details</mat-card-title></mat-card-header>
          <mat-card-content>
            <dl>
              <dt>Employee number</dt><dd>{{ emp.employeeNumber }}</dd>
              <dt>Status</dt><dd>{{ emp.isActive ? 'Active' : 'Inactive' }}</dd>
              <dt>Role</dt><dd>{{ emp.role }}</dd>
              <dt>Email</dt><dd>{{ emp.email }}</dd>
              <dt>Phone</dt><dd>{{ emp.phoneNumber }}</dd>
              <dt>National ID</dt><dd>{{ emp.nationalId }}</dd>
              <dt>Date of birth</dt><dd>{{ emp.dateOfBirth | date: 'mediumDate' }} (age {{ emp.age }})</dd>
              <dt>Created</dt><dd>{{ emp.createdAtUtc | date: 'medium' }}</dd>
            </dl>
          </mat-card-content></mat-card>

        <mat-card><mat-card-header><mat-card-title>Signature</mat-card-title></mat-card-header>
          <mat-card-content>
            <app-signature-view [loader]="loader" [version]="version()" />
            <p class="hint">Upload a PNG/JPEG (max 512 KB) or draw one.</p>
            <input #file type="file" accept="image/png,image/jpeg" hidden (change)="upload(emp, file)" />
            <button mat-stroked-button (click)="file.click()"><mat-icon>upload</mat-icon> Upload image</button>
            <app-signature-pad class="pad" (signed)="uploadBlob(emp, $event)" />
          </mat-card-content></mat-card>

        <mat-card><mat-card-header><mat-card-title>Reset password</mat-card-title></mat-card-header>
          <mat-card-content>
            <form (ngSubmit)="reset(emp)" class="reset">
              <mat-form-field appearance="outline"><mat-label>New password</mat-label>
                <input matInput type="password" [formControl]="password" autocomplete="new-password" />
                @if (password.touched && password.invalid) { <mat-error>At least 8 characters</mat-error> }
              </mat-form-field>
              <button mat-flat-button color="primary" type="submit">Reset password</button>
            </form>
          </mat-card-content></mat-card>
      </div>
    }`,
  styles: `
    .head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .btns { display: flex; gap: 8px; flex-wrap: wrap; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; align-items: start; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 12px 0 0; }
    dt { color: #64748b; } dd { margin: 0; word-break: break-word; }
    .hint { color: #64748b; font-size: .85rem; } .pad { display: block; margin-top: 12px; }
    .reset { display: flex; flex-direction: column; gap: 4px; padding-top: 12px; }`
})
export class EmployeeDetailComponent implements OnInit {
  readonly id = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  protected readonly e = signal<EmployeeDetails | null>(null);
  protected readonly version = signal(0);
  protected readonly password = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] });
  protected readonly loader = () => this.api.employeeSignature(this.id());

  ngOnInit(): void { this.load(); }

  private load(): void {
    this.api.employee(this.id()).subscribe({
      next: e => this.e.set(e),
      error: err => { this.notify.error(err); this.router.navigate(['/admin/employees']); }
    });
  }

  protected toggleStatus(emp: EmployeeDetails): void {
    const next = !emp.isActive;
    this.dialog.open(ConfirmDialogComponent, {
      data: { title: `${next ? 'Activate' : 'Deactivate'} employee?`, message: next ? 'They will be able to sign in and check in again.' : 'They will no longer be able to sign in or check in.', confirmText: next ? 'Activate' : 'Deactivate', danger: !next }
    }).afterClosed().subscribe(ok => ok && this.api.setStatus(emp.id, next).subscribe({
      next: () => { this.notify.success(next ? 'Employee activated.' : 'Employee deactivated.'); this.load(); },
      error: err => this.notify.error(err)
    }));
  }

  protected upload(emp: EmployeeDetails, input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (file) this.uploadBlob(emp, file, file.name);
    input.value = '';
  }

  protected uploadBlob(emp: EmployeeDetails, blob: Blob, name = 'signature.png'): void {
    this.api.uploadEmployeeSignature(emp.id, blob, name).subscribe({
      next: () => { this.notify.success('Signature saved.'); this.version.update(v => v + 1); this.load(); },
      error: err => this.notify.error(err)
    });
  }

  protected reset(emp: EmployeeDetails): void {
    if (this.password.invalid) { this.password.markAsTouched(); return; }
    this.api.resetPassword(emp.id, this.password.value).subscribe({
      next: () => { this.notify.success('Password reset.'); this.password.reset(''); },
      error: err => this.notify.error(err) // shows the server's first password-policy message
    });
  }
}
