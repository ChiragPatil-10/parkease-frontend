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
import { guestGuard } from './guest.guard';
import { UserRole } from '../../models/auth/user-role.enum';
import { SESSION_STORAGE_KEY, makeToken, storeSession } from '../../testing/session';

describe('guestGuard', () => {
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
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;
  }

  it('lets a logged-out visitor through', () => {
    expect(runGuard()).toBe(true);
  });

  it('sends a logged-in Driver to /lots', () => {
    storeSession(UserRole.Driver);
    expect(router.serializeUrl(runGuard() as UrlTree)).toBe('/lots');
  });

  it('sends a logged-in Manager to /manager/lots', () => {
    storeSession(UserRole.Manager);
    expect(router.serializeUrl(runGuard() as UrlTree)).toBe('/manager/lots');
  });

  it('sends a logged-in Admin to /admin/approvals', () => {
    storeSession(UserRole.Admin);
    expect(router.serializeUrl(runGuard() as UrlTree)).toBe('/admin/approvals');
  });

  async function guardAfterRefresh(answer: object | null, status = 200): Promise<string | boolean> {
    const result = firstValueFrom(runGuard() as unknown as Observable<boolean | UrlTree>);
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/auth/refresh'))
      .flush(answer, { status, statusText: 'x' });
    const value = await result;
    return value instanceof UrlTree ? router.serializeUrl(value) : value;
  }

  it('shows the login page when the session is over', async () => {
    storeSession(UserRole.Driver, makeToken(-60));
    expect(await guardAfterRefresh(null, 401)).toBe(true);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('sends a returning user home after the refresh', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '1');
    const user = { userId: '1', role: UserRole.Manager };
    expect(
      await guardAfterRefresh({
        success: true,
        data: { accessToken: makeToken(900), expiresAt: '', user },
      }),
    ).toBe('/manager/lots');
  });
});
