import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, defer, switchMap, throwError } from 'rxjs';
import { AUTH_API } from '../../constants/auth.constants';
import { AuthService } from '../../services/auth.service';

/** Signing in and out: no access token, but the refresh cookie must be sent or stored. */
const SIGN_IN_PATHS: readonly string[] = [
  AUTH_API.login,
  AUTH_API.registerPrefix,
  AUTH_API.refresh,
  AUTH_API.logout,
  AUTH_API.forgotPassword,
  AUTH_API.resetPassword,
];

const REFRESH_AHEAD_SECONDS = 30;

function pathOf(url: string): string {
  return new URL(url, 'http://localhost').pathname;
}

function isUnauthorized(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 401;
}

/**
 * Adds the access token. When it is about to end, or the API answers 401, the session is refreshed and the request
 * is sent (again). That is safe for every method: a request with 401 was not carried out. When the refresh fails,
 * the page gets that error: 401 when the session is over, anything else when it may work later.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const path = pathOf(req.url);

  if (SIGN_IN_PATHS.some((prefix) => path.startsWith(prefix))) {
    return next(req.clone({ withCredentials: true }));
  }

  const session = auth.getSession();
  if (!session) {
    return next(req);
  }

  const send = () =>
    defer(() => {
      const token = auth.getSession()?.accessToken;
      return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
    });

  if (!auth.hasValidToken(session, REFRESH_AHEAD_SECONDS)) {
    return auth.refresh().pipe(switchMap(send));
  }

  return send().pipe(
    catchError((err: unknown) => {
      // The password endpoint answers 401 for a wrong old password.
      if (!isUnauthorized(err) || path === AUTH_API.password || !auth.getSession()) {
        return throwError(() => err);
      }
      const refreshedMeanwhile = auth.getSession()?.accessToken !== session.accessToken;
      return refreshedMeanwhile ? send() : auth.refresh().pipe(switchMap(send));
    }),
  );
};
