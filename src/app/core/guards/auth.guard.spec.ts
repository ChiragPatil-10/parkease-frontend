import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { AUTH_API } from '../../constants/auth.constants';
import { authGuard } from './auth.guard';
import { UserRole } from '../../models/auth/user-role.enum';
import { SESSION_STORAGE_KEY, makeToken, storeSession } from '../../testing/session';

describe('authGuard', () => {
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    router = TestBed.inject(Router);
  });

  function runGuard(): boolean | UrlTree {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;
  }

  it('allows a session with an unexpired token', () => {
    storeSession(UserRole.Driver);
    expect(runGuard()).toBe(true);
  });

  it('redirects a logged-out visitor to /login', () => {
    expect(router.serializeUrl(runGuard() as UrlTree)).toBe('/login');
  });

  /** The guard has to ask the server; answers the refresh request. */
  async function guardAfterRefresh(answer: object | null, status = 200): Promise<string | boolean> {
    const result = firstValueFrom(runGuard() as unknown as Observable<boolean | UrlTree>);
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith(AUTH_API.refresh))
      .flush(answer, { status, statusText: 'x' });
    const value = await result;
    return value instanceof UrlTree ? router.serializeUrl(value) : value;
  }

  const fresh = () => ({
    success: true,
    data: {
      accessToken: makeToken(900),
      expiresAt: '',
      user: { userId: '1', role: UserRole.Driver },
    },
  });

  it('refreshes an expired token and stays on the page', async () => {
    storeSession(UserRole.Driver, makeToken(-60));
    expect(await guardAfterRefresh(fresh())).toBe(true);
  });

  it('gets the session back after a reload, when only the marker is left', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '1');
    expect(await guardAfterRefresh(fresh())).toBe(true);
  });

  for (const [what, token] of [
    ['an expired', makeToken(-60)],
    ['a malformed', 'not-a-jwt'],
    ['an endless', `${btoa('{}')}.${btoa('{"sub":"1"}')}.sig`],
  ]) {
    it(`goes to /login with ${what} token when the session is over`, async () => {
      storeSession(UserRole.Driver, token);
      expect(await guardAfterRefresh(null, 401)).toBe('/login');
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    });
  }

  it('goes to /login but keeps the marker when the server does not answer', async () => {
    storeSession(UserRole.Driver, makeToken(-60));
    expect(await guardAfterRefresh(null, 503)).toBe('/login');
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBe('1');
  });
});
