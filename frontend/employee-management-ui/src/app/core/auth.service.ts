import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, map, Observable, of, shareReplay, tap } from 'rxjs';
import { AuthResponse, AuthUser } from './models';

/**
 * Holds the session. The short-lived access token lives only in memory (never localStorage);
 * the refresh token is an HttpOnly cookie managed by the browser and the API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<AuthUser | null>(null);
  private token: string | null = null;
  private refreshing$: Observable<AuthResponse | null> | null = null;

  readonly user = this._user.asReadonly();
  readonly isAdmin = computed(() => this._user()?.role === 'Admin');
  readonly isLoggedIn = computed(() => this._user() !== null);
  readonly timeZone = signal('UTC');

  get accessToken(): string | null { return this.token; }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(tap(r => this.setSession(r)));
  }

  /** Restores a session from the refresh cookie (called on app start and on 401). Shared so parallel calls refresh once. */
  refresh(): Observable<AuthResponse | null> {
    this.refreshing$ ??= this.http.post<AuthResponse>('/api/auth/refresh-token', {}).pipe(
      tap(r => this.setSession(r)),
      catchError(() => { this.clear(); return of(null); }),
      finalize(() => (this.refreshing$ = null)),
      shareReplay(1));
    return this.refreshing$;
  }

  restoreSession(): Promise<void> {
    return new Promise(resolve => this.refresh().pipe(map(() => void 0)).subscribe({ complete: resolve, error: resolve }));
  }

  logout(): void {
    this.http.post('/api/auth/logout', {}).pipe(catchError(() => of(null))).subscribe(() => {
      this.clear();
      this.router.navigate(['/login']);
    });
  }

  expireSession(): void {
    this.clear();
    this.router.navigate(['/login']);
  }

  homeUrl(): string { return this.isAdmin() ? '/admin/dashboard' : '/me/home'; }

  private setSession(r: AuthResponse): void {
    this.token = r.accessToken;
    this.timeZone.set(r.businessTimeZone);
    this._user.set(r.user);
  }

  private clear(): void {
    this.token = null;
    this._user.set(null);
  }
}
