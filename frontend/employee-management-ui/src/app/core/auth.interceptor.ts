import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const isAuthEndpoint = (url: string) => /\/api\/auth\/(login|refresh-token|logout)/.test(url);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const withToken = (r: HttpRequest<unknown>) =>
    auth.accessToken && !isAuthEndpoint(r.url) ? r.clone({ setHeaders: { Authorization: `Bearer ${auth.accessToken}` } }) : r;

  return next(withToken(req)).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthEndpoint(req.url)) return throwError(() => err);
      // Access token expired: refresh once, then replay the request.
      return auth.refresh().pipe(
        switchMap(session => {
          if (!session) { auth.expireSession(); return throwError(() => err); }
          return next(withToken(req));
        }));
    }));
};
