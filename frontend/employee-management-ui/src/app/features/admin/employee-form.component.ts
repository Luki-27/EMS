import { Component, inject, input, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { applyServerErrors } from '../../core/errors';
import { EmployeeForm, Role } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { toIsoDate } from '../../core/format';

const PASSWORD = [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/)];

/** Create (no id) or edit (route param :id) an employee. Server-side rules are authoritative; these mirror them for fast feedback. */
@Component({
  selector: 'app-employee-form',
  imports: [ReactiveFormsModule, RouterLink, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatProgressBarModule],
  template: `
    <div class="page-header">
      <div><h1>{{ id() ? 'Edit employee' : 'Add employee' }}</h1>
        <p>{{ id() ? 'Update personal and account details.' : 'Creates the employee record and their sign-in account.' }}</p></div>
      <a mat-stroked-button routerLink="/admin/employees">Back to employees</a>
    </div>
    @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
    <mat-card class="form-card">
      <mat-card-content>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="grid">
          @for (f of fields; track f.name) {
            @if (f.name !== 'password' || !id()) {
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ f.label }}</mat-label>
                <input matInput [type]="f.type ?? 'text'" [formControlName]="f.name" [attr.autocomplete]="f.name === 'password' ? 'new-password' : 'off'" />
                @if (form.get(f.name)?.errors; as e) { <mat-error>{{ message(f.name, e) }}</mat-error> }
              </mat-form-field>
            }
          }
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Role</mat-label>
            <mat-select formControlName="role"><mat-option value="Employee">Employee</mat-option><mat-option value="Admin">Admin</mat-option></mat-select>
          </mat-form-field>
          <div class="buttons">
            <a mat-button routerLink="/admin/employees">Cancel</a>
            <button mat-flat-button color="primary" type="submit" [disabled]="saving()">{{ id() ? 'Save changes' : 'Create employee' }}</button>
          </div>
        </form>
      </mat-card-content>
    </mat-card>`,
  styles: `
    .form-card { max-width: 920px; padding: 10px 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; padding-top: 12px; align-items: start; }
    .buttons { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; padding-top: 14px; border-top: 1px solid var(--app-border); }`
})
export class EmployeeFormComponent implements OnInit {
  readonly id = input<string>();
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);
  private rowVersion?: string;

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly maxDob = toIsoDate(new Date(new Date().getFullYear() - 16, new Date().getMonth(), new Date().getDate()));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    phoneNumber: ['', [Validators.required, Validators.pattern(/^\+?[0-9\s\-().]{8,20}$/)]],
    nationalId: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9]{6,20}$/)]],
    dateOfBirth: ['', [Validators.required, (c: AbstractControl) => (c.value && c.value > this.maxDob ? { adult: true } : null)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', PASSWORD],
    role: ['Employee' as Role]
  });

  protected readonly fields = [
    { name: 'firstName', label: 'First name' }, { name: 'lastName', label: 'Last name' },
    { name: 'phoneNumber', label: 'Phone number', type: 'tel' }, { name: 'nationalId', label: 'National ID' },
    { name: 'dateOfBirth', label: 'Date of birth', type: 'date' }, { name: 'email', label: 'Email (login)', type: 'email' },
    { name: 'password', label: 'Initial password', type: 'password' }
  ];

  ngOnInit(): void {
    const id = this.id();
    if (!id) return;
    this.form.controls.password.clearValidators();
    this.form.controls.password.updateValueAndValidity();
    this.loading.set(true);
    this.api.employee(id).subscribe({
      next: e => {
        this.rowVersion = e.rowVersion;
        this.form.patchValue({ ...e, email: e.email ?? '', role: e.role ?? 'Employee' });
        this.loading.set(false);
      },
      error: err => { this.loading.set(false); this.notify.error(err); this.router.navigate(['/admin/employees']); }
    });
  }

  protected message(name: string, e: Record<string, unknown>): string {
    if (typeof e['server'] === 'string') return e['server'];
    if (e['required']) return 'This field is required';
    if (e['email']) return 'Enter a valid email address';
    if (e['minlength'] || e['maxlength']) return name === 'password' ? 'At least 8 characters' : 'Must be 2–50 characters';
    if (e['adult']) return 'Employee must be at least 16 years old';
    if (e['pattern']) return ({ phoneNumber: 'Enter a valid phone number', nationalId: '6–20 letters or digits', password: 'Needs upper, lower, digit and symbol' } as Record<string, string>)[name] ?? 'Invalid format';
    return 'Invalid value';
  }

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const body: EmployeeForm = { ...raw, rowVersion: this.rowVersion };
    const id = this.id();
    if (id) delete body.password;
    const request = id ? this.api.updateEmployee(id, body) : this.api.createEmployee(body);
    request.subscribe({
      next: e => { this.notify.success(id ? 'Employee updated.' : 'Employee created.'); this.router.navigate(['/admin/employees', e.id]); },
      error: err => {
        this.saving.set(false);
        if (!applyServerErrors(err, this.form)) this.notify.error(err);
        else this.notify.error('Please fix the highlighted fields.');
        // A National ID conflict arrives as a plain 409: attach it to the field for clarity.
        if (err?.status === 409 && String(err?.error?.detail).includes('National ID')) this.form.controls.nationalId.setErrors({ server: err.error.detail });
      }
    });
  }
}
