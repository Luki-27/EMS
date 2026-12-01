import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { InitialsPipe } from '../../core/format';
import { EmployeeProfile } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { SignaturePadComponent } from '../../shared/signature-pad.component';
import { SignatureViewComponent } from '../../shared/signature-view.component';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatProgressBarModule,
    SignatureViewComponent, SignaturePadComponent, InitialsPipe],
  template: `
    <div class="page-header"><div><h1>My profile</h1><p>Your details, signature and password.</p></div></div>
    @if (!p()) { <mat-progress-bar mode="indeterminate" /> }
    @if (p(); as me) {
      <div class="grid">
        <mat-card>
          <div class="identity"><span class="avatar avatar-lg">{{ me.fullName | initials }}</span>
            <div><strong>{{ me.fullName }}</strong><span class="muted">{{ me.employeeNumber }}</span></div></div>
          <div class="card-body">
            <dl class="details">
              <dt>Email</dt><dd>{{ me.email }}</dd><dt>Role</dt><dd>{{ me.role }}</dd>
              <dt>Phone</dt><dd>{{ me.phoneNumber }}</dd><dt>National ID</dt><dd>{{ me.maskedNationalId }}</dd><dt>Age</dt><dd>{{ me.age }}</dd>
            </dl>
            <p class="hint">Identity details can only be changed by an administrator.</p>
          </div>
        </mat-card>

        <mat-card>
          <h2 class="card-title">Signature</h2>
          <div class="card-body">
            <app-signature-view [loader]="loader" [version]="version()" />
            @if (!me.hasSignature) {
              <p class="hint">No signature yet. Upload a PNG/JPEG (max 512 KB) or draw one below.</p>
              <input #file type="file" accept="image/png,image/jpeg" hidden (change)="upload(file)" />
              <button mat-stroked-button (click)="file.click()"><mat-icon>upload</mat-icon> Upload image</button>
              <app-signature-pad class="pad" (signed)="send($event, 'signature.png')" />
            } @else { <p class="hint">To change your signature, contact an administrator.</p> }
          </div>
        </mat-card>

        <mat-card>
          <h2 class="card-title">Change password</h2>
          <div class="card-body">
            <form [formGroup]="pw" (ngSubmit)="changePassword()" class="pw">
              <mat-form-field appearance="outline"><mat-label>Current password</mat-label><input matInput type="password" formControlName="current" autocomplete="current-password" /></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>New password</mat-label><input matInput type="password" formControlName="next" autocomplete="new-password" />
                @if (pw.controls.next.touched && pw.controls.next.invalid) { <mat-error>At least 8 characters</mat-error> }</mat-form-field>
              <button mat-flat-button color="primary" type="submit">Change password</button>
            </form>
          </div>
        </mat-card>
      </div>
    }`,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(330px, 100%), 1fr)); gap: 16px; align-items: start; }
    .identity { display: flex; align-items: center; gap: 14px; padding: 20px 20px 0; }
    .identity strong { display: block; font-size: 1.1rem; }
    .hint { color: var(--app-muted); font-size: .82rem; } .pad { display: block; margin-top: 14px; }
    .pw { display: flex; flex-direction: column; gap: 4px; }`
})
export class ProfileComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);
  protected readonly p = signal<EmployeeProfile | null>(null);
  protected readonly version = signal(0);
  protected readonly loader = () => this.api.mySignature();
  protected readonly pw = inject(FormBuilder).nonNullable.group({
    current: ['', Validators.required], next: ['', [Validators.required, Validators.minLength(8)]]
  });

  ngOnInit(): void { this.load(); }

  private load(): void { this.api.profile().subscribe({ next: p => this.p.set(p), error: e => this.notify.error(e) }); }

  protected upload(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (file) this.send(file, file.name);
    input.value = '';
  }

  protected send(blob: Blob, name: string): void {
    this.api.uploadMySignature(blob, name).subscribe({
      next: () => { this.notify.success('Signature saved.'); this.version.update(v => v + 1); this.load(); },
      error: e => this.notify.error(e)
    });
  }

  protected changePassword(): void {
    if (this.pw.invalid) { this.pw.markAllAsTouched(); return; }
    const { current, next } = this.pw.getRawValue();
    this.api.changePassword(current, next).subscribe({
      next: () => { this.notify.success('Password changed. Please sign in again.'); this.auth.expireSession(); },
      error: e => this.notify.error(e)
    });
  }
}
