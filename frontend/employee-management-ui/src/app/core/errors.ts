import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Problem } from './models';

export function problemMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const p = err.error as Problem | null;
    if (err.status === 0) return 'Cannot reach the server. Please check your connection.';
    if (err.status === 429) return 'Too many requests. Please wait a moment and try again.';
    if (p?.detail) return p.detail;
    if (p?.errors) return Object.values(p.errors).flat()[0] ?? p.title ?? 'Validation failed.';
    if (p?.title) return p.title;
  }
  return 'Something went wrong. Please try again.';
}

/** Pushes server-side field errors (PascalCase keys) onto matching camelCase form controls. */
export function applyServerErrors(err: unknown, form: FormGroup): boolean {
  const errors = err instanceof HttpErrorResponse ? (err.error as Problem | null)?.errors : null;
  if (!errors) return false;
  let applied = false;
  for (const [key, messages] of Object.entries(errors)) {
    const control: AbstractControl | null = form.get(key.charAt(0).toLowerCase() + key.slice(1));
    if (control) { control.setErrors({ server: messages[0] }); control.markAsTouched(); applied = true; }
  }
  return applied;
}
