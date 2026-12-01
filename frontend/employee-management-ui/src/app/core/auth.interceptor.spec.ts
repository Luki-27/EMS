import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';
import { AuthResponse } from './models';

const session = (token: string): AuthResponse => ({
  accessToken: token, expiresAtUtc: '', businessTimeZone: 'UTC',
  user: { userId: '1', employeeId: null, email: 'a@b.c', fullName: 'A', role: 'Admin' }
});

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.login('a@b.c', 'x').subscribe();
    ctrl.expectOne('/api/auth/login').flush(session('token-1'));
  });

  afterEach(() => ctrl.verify());

  it('attaches the bearer token to API calls', () => {
    http.get('/api/employees').subscribe();
    expect(ctrl.expectOne('/api/employees').request.headers.get('Authorization')).toBe('Bearer token-1');
  });

  it('refreshes once on 401 and replays the request with the new token', () => {
    let result: unknown;
    http.get('/api/employees').subscribe(r => (result = r));

    ctrl.expectOne('/api/employees').flush({}, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne('/api/auth/refresh-token').flush(session('token-2'));
    const retry = ctrl.expectOne('/api/employees');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer token-2');
    retry.flush({ ok: true });

    expect(result).toEqual({ ok: true });
  });

  it('does not attach the token to the login call', () => {
    http.post('/api/auth/login', {}).subscribe();
    expect(ctrl.expectOne('/api/auth/login').request.headers.has('Authorization')).toBeFalse();
  });
});
