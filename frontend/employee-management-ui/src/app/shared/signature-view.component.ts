import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { Observable } from 'rxjs';

/** Loads the (authenticated) signature image as a blob; shows a placeholder if none exists. */
@Component({
  selector: 'app-signature-view',
  template: `
    @if (url(); as src) { <img [src]="src" alt="Signature" /> }
    @else { <p class="empty">{{ loading() ? 'Loading…' : 'No signature on file.' }}</p> }`,
  styles: `
    img { max-width: 320px; width: 100%; background: #fff; border: 1px solid #dce5eb; border-radius: 8px; padding: 6px; }
    .empty { color: #64748b; margin: 0; }`
})
export class SignatureViewComponent {
  readonly loader = input.required<() => Observable<Blob>>();
  /** Change this value to force a reload (e.g. after an upload). */
  readonly version = input(0);
  readonly url = signal<string | null>(null);
  readonly loading = signal(true);

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.revoke());
    effect(() => {
      this.version();
      const load = this.loader();
      this.loading.set(true);
      load().subscribe({
        next: blob => { this.revoke(); this.url.set(URL.createObjectURL(blob)); this.loading.set(false); },
        error: () => { this.revoke(); this.url.set(null); this.loading.set(false); }
      });
    });
  }

  private revoke(): void {
    const current = this.url();
    if (current) URL.revokeObjectURL(current);
  }
}
