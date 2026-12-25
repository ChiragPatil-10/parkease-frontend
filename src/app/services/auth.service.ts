import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, throwError, timeout } from 'rxjs';
import { ApiService } from './api.service';
import { AUTH_API } from '../constants/auth.constants';
import { ApiResponse } from '../models/api-response.model';
import { PagedResponse } from '../models/paged-response.model';
import {
  AuthResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  ManagerApplicationDto,
  RegisterDriverRequest,
  RegisterManagerRequest,
  RejectManagerRequest,
  ResetPasswordRequest,
  UpdateProfileRequest,
} from '../models/auth/auth.model';
import { ApplicationStatus } from '../models/auth/application-status.enum';
import { AuthUser } from '../models/auth/user.model';
import { UserRole } from '../models/auth/user-role.enum';
import { UserSummaryDto } from '../models/auth/user-summary.model';

/**
 * Holds only the id of the signed-in user, never a token. It tells a new page that a refresh is worth trying, and
 * other tabs that someone signed out or in.
 */
export const SESSION_STORAGE_KEY = 'parkease.session';

const REFRESH_TIMEOUT_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);

  /** In memory only, so a script injected into the page finds no token in the browser's storage. */
  private session: AuthResponse | null = null;
  private refreshing: Observable<AuthResponse> | null = null;

  constructor() {
    // Older versions kept both tokens here.
    if (localStorage.getItem(SESSION_STORAGE_KEY)?.startsWith('{')) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }

  login(request: LoginRequest): Observable<ApiResponse<AuthResponse>> {
    return this.api.post<AuthResponse>(AUTH_API.login, request);
  }

  registerDriver(request: RegisterDriverRequest): Observable<ApiResponse<AuthResponse>> {
    return this.api.post<AuthResponse>(AUTH_API.registerDriver, request);
  }

  registerManager(request: RegisterManagerRequest): Observable<ApiResponse<ManagerApplicationDto>> {
    return this.api.post<ManagerApplicationDto>(AUTH_API.registerManager, request);
  }

  forgotPassword(request: ForgotPasswordRequest): Observable<ApiResponse<unknown>> {
    return this.api.post(AUTH_API.forgotPassword, request);
  }

  resetPassword(request: ResetPasswordRequest): Observable<ApiResponse<unknown>> {
    return this.api.post(AUTH_API.resetPassword, request);
  }

  getProfile(): Observable<ApiResponse<AuthUser>> {
    return this.api.get<AuthUser>(AUTH_API.profile);
  }

  updateProfile(request: UpdateProfileRequest): Observable<ApiResponse<AuthUser>> {
    return this.api.put<AuthUser>(AUTH_API.profile, request);
  }

  changePassword(request: ChangePasswordRequest): Observable<ApiResponse<unknown>> {
    return this.api.put(AUTH_API.password, request);
  }

  getUsers(page: number, pageSize: number): Observable<ApiResponse<PagedResponse<UserSummaryDto>>> {
    return this.api.get<PagedResponse<UserSummaryDto>>(AUTH_API.users, { page, pageSize });
  }

  suspendUser(userId: string): Observable<ApiResponse<unknown>> {
    return this.api.put(AUTH_API.suspendUser(userId), {});
  }

  reactivateUser(userId: string): Observable<ApiResponse<unknown>> {
    return this.api.put(AUTH_API.reactivateUser(userId), {});
  }

  getManagerApplications(
    page: number,
    pageSize: number,
    status?: ApplicationStatus,
  ): Observable<ApiResponse<PagedResponse<ManagerApplicationDto>>> {
    const params: Record<string, string | number> = { page, pageSize };
    if (status) {
      params['status'] = status;
    }
    return this.api.get<PagedResponse<ManagerApplicationDto>>(AUTH_API.managerApplications, params);
  }

  approveManagerApplication(applicationId: string): Observable<ApiResponse<unknown>> {
    return this.api.put(AUTH_API.approveManager(applicationId), {});
  }

  /** Sends { feedback } with the trimmed text (max 500), or {} when it is empty. */
  rejectManagerApplication(
    applicationId: string,
    feedback?: string,
  ): Observable<ApiResponse<unknown>> {
    const trimmed = feedback?.trim();
    const body: RejectManagerRequest = trimmed ? { feedback: trimmed } : {};
    return this.api.put(AUTH_API.rejectManager(applicationId), body);
  }

  /** Home route for a role: where to land after login/registration, and where logged-in users are bounced to from guest pages. */
  resolvePostAuthRoute(role: UserRole): string {
    switch (role) {
      case UserRole.Driver:
        return '/lots';
      case UserRole.Manager:
        return '/manager/lots';
      default:
        return '/admin/approvals';
    }
  }

  /**
   * Exchanges the refresh cookie for a new session. Calls that arrive together share one request. A 401 means the
   * session is over; any other failure keeps it, so a short outage does not sign anyone out.
   */
  refresh(): Observable<AuthResponse> {
    this.refreshing ??= this.api.post<AuthResponse>(AUTH_API.refresh, {}).pipe(
      timeout(REFRESH_TIMEOUT_MS),
      map((res) => {
        // Signed out while the request was running, or an empty answer.
        if (!res.data || !this.mayHaveSession()) {
          throw new HttpErrorResponse({ status: 401 });
        }
        this.saveSession(res.data);
        return res.data;
      }),
      catchError((err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 401) {
          this.clearSession();
        }
        return throwError(() => err);
      }),
      finalize(() => (this.refreshing = null)),
      shareReplay(1),
    );
    return this.refreshing;
  }

  /** True with a usable session, after refreshing it when needed. Never fails. */
  restore(): Observable<boolean> {
    if (this.session && this.hasValidToken(this.session)) {
      return of(true);
    }
    if (!this.mayHaveSession()) {
      return of(false);
    }
    return this.refresh().pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  /** Someone signed in on this browser and did not sign out. The session itself may have ended on the server. */
  mayHaveSession(): boolean {
    return localStorage.getItem(SESSION_STORAGE_KEY) !== null;
  }

  /** Another tab signed out or in: forget this tab's session without touching the other one. */
  dropMemorySession(): void {
    this.session = null;
  }

  /** Clears the local session, then best-effort ends it on the server; a failed call never blocks logging out. */
  logout(): void {
    const signedIn = this.mayHaveSession();
    this.clearSession();
    if (signedIn) {
      this.api.post(AUTH_API.logout, {}).subscribe({ error: () => undefined });
    }
  }

  /** True when the access token is a well-formed JWT that is still good for `forSeconds`. */
  hasValidToken(session: AuthResponse, forSeconds = 0): boolean {
    try {
      const payload = session.accessToken.split('.')[1];
      const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      const exp = (JSON.parse(json) as { exp?: unknown }).exp;
      return typeof exp === 'number' && exp * 1000 > Date.now() + forSeconds * 1000;
    } catch {
      return false;
    }
  }

  saveSession(auth: AuthResponse): void {
    this.session = auth;
    localStorage.setItem(SESSION_STORAGE_KEY, auth.user.userId);
  }

  getSession(): AuthResponse | null {
    return this.session;
  }

  getCurrentUser(): AuthUser | null {
    return this.getSession()?.user ?? null;
  }

  /** Merges changed profile fields into the session. The token is left untouched. */
  updateSessionUser(user: Partial<AuthUser>): void {
    const session = this.getSession();
    if (!session) {
      return;
    }
    this.saveSession({ ...session, user: { ...session.user, ...user } });
  }

  clearSession(): void {
    this.session = null;
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}
