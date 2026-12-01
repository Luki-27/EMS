import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { problemMessage } from '../../core/errors';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="wrap">
      <aside class="hero">
        <div class="brand"><span class="logo"><mat-icon>badge</mat-icon></span> Employee Hub</div>
        <div>
          <h2>Attendance and people management, in one place.</h2>
          <ul>
            <li><mat-icon>how_to_reg</mat-icon> Daily check-in and check-out with server-verified time</li>
            <li><mat-icon>groups</mat-icon> Employee records, signatures and weekly hours</li>
            <li><mat-icon>verified_user</mat-icon> Role-based access with a full audit trail</li>
          </ul>
        </div>
        <small>Employee Management &amp; Attendance System</small>
      </aside>
      <section class="panel">
        <div class="card">
          <div class="mobile-brand"><span class="logo"><mat-icon>badge</mat-icon></span> Employee Hub</div>
          <h1>Welcome back</h1>
          <p class="muted">Sign in to continue to your workspace.</p>
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <mat-form-field appearance="outline">
              <mat-label>Email</mat-label>
              <mat-icon matPrefix>mail</mat-icon>
              <input matInput type="email" formControlName="email" autocomplete="username" />
              @if (form.controls.email.touched && form.controls.email.invalid) { <mat-error>A valid email is required</mat-error> }
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Password</mat-label>
              <mat-icon matPrefix>lock</mat-icon>
              <input matInput [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
              <button mat-icon-button matSuffix type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'">
                <mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon>
              </button>
              @if (form.controls.password.touched && form.controls.password.invalid) { <mat-error>Password is required</mat-error> }
            </mat-form-field>
            @if (error()) { <p class="error" role="alert"><mat-icon>error</mat-icon> {{ error() }}</p> }
            <button mat-flat-button color="primary" type="submit" [disabled]="busy()">
              @if (busy()) { <mat-spinner diameter="20" /> } @else { Sign in }
            </button>
          </form>
        </div>
      </section>
    </div>`,
  styles: `
    .wrap { min-height: 100vh; min-height: 100dvh; display: grid; grid-template-columns: 1.1fr 1fr; background: var(--app-surface); }
    .hero {
      display: flex; flex-direction: column; justify-content: space-between; gap: 32px; padding: 48px 56px; color: #e2e8f0;
      background: radial-gradient(circle at 85% 12%, rgba(99, 102, 241, .45), transparent 42%),
                  radial-gradient(circle at 10% 90%, rgba(14, 165, 233, .25), transparent 40%), var(--app-sidebar);
    }
    .hero h2 { font-size: clamp(1.7rem, 3vw, 2.4rem); line-height: 1.2; letter-spacing: -.02em; color: #fff; max-width: 480px; margin: 0 0 28px; font-weight: 700; }
    .hero ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
    .hero li { display: flex; align-items: center; gap: 14px; font-size: .95rem; }
    .hero li mat-icon { padding: 8px; width: 38px; height: 38px; font-size: 22px; border-radius: 10px; background: rgba(148, 163, 184, .14); color: #a5b4fc; }
    .hero small { color: #94a3b8; }
    .brand, .mobile-brand { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 1.1rem; }
    .brand { color: #fff; }
    .logo { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: linear-gradient(135deg, #6366f1, #4338ca); color: #fff; }
    .mobile-brand { display: none; margin-bottom: 32px; }
    .panel { display: grid; place-items: center; padding: 32px 20px; }
    .card { width: 100%; max-width: 380px; }
    .card h1 { font-size: 1.8rem; }
    .card > p { margin: 8px 0 28px; }
    form { display: flex; flex-direction: column; gap: 6px; }
    mat-icon[matPrefix] { margin: 0 8px 0 12px; color: var(--app-muted); }
    .error { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; padding: 10px 12px; border-radius: 10px; background: var(--app-danger-soft); color: var(--app-danger); font-size: .88rem; }
    button[type=submit] { height: 46px; font-size: .95rem; }
    @media (max-width: 860px) { .wrap { grid-template-columns: 1fr; } .hero { display: none; } .mobile-brand { display: flex; } }`
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly show = signal(false);

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.busy.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigateByUrl(this.auth.homeUrl()),
      error: err => { this.error.set(problemMessage(err)); this.busy.set(false); }
    });
  }
}
