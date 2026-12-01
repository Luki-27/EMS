import { inject, Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { problemMessage } from './errors';

@Injectable({ providedIn: 'root' })
export class NotifyService {
  private readonly bar = inject(MatSnackBar);
  success(message: string) { this.bar.open(message, 'OK', { duration: 3500, panelClass: 'toast-success' }); }
  error(err: unknown) { this.bar.open(typeof err === 'string' ? err : problemMessage(err), 'Dismiss', { duration: 6000, panelClass: 'toast-error' }); }
}
