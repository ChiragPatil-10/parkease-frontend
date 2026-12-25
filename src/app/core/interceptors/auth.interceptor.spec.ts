import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AUTH_API } from '../../constants/auth.constants';
import { UserRole } from '../../models/auth/user-role.enum';
import { AuthService, SESSION_STORAGE_KEY } from '../../services/auth.service';
import { makeToken, storeSession } from '../../testing/session';
import { authInterceptor } from './auth.interceptor';

const URL = 'http://localhost:5000/api/bookings/my';
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let http: HttpClient;
  let mock: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    mock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => mock.verify());

  const refreshRequest = () => mock.expectOne((req) => req.url.endsWith(AUTH_API.refresh));
  const answerRefresh = (token: string) =>
    refreshRequest().flush({
      success: true,
      data: { accessToken: token, expiresAt: '', user: { userId: '1', role: UserRole.Driver } },
    });

  it('sends the token, and never the cookie, with ordinary requests', () => {
    const token = makeToken(600);
    storeSession(UserRole.Driver, token);
    http.get(URL).subscribe();
    const { request } = mock.expectOne(URL);
    expect(request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(request.withCredentials).toBe(false);
  });

  it('keeps every token out of the browser storage', () => {
    storeSession(UserRole.Driver);
    expect(JSON.stringify({ ...localStorage })).toBe(
      JSON.stringify({ [SESSION_STORAGE_KEY]: '1' }),
    );
    expect(sessionStorage.length).toBe(0);
  });

  it('refreshes once for several requests that get a 401, then repeats them', () => {
    storeSession(UserRole.Driver);
    const fresh = makeToken(900);
    const answers: unknown[] = [];
    http.get(URL).subscribe((a) => answers.push(a));
    http.post(URL, { a: 1 }).subscribe((a) => answers.push(a));
    mock.match(URL).forEach((req) => req.flush(null, unauthorized));

    answerRefresh(fresh);

    const repeated = mock.match(URL);
    expect(repeated.map((r) => r.request.method)).toEqual(['GET', 'POST']);
    expect(repeated[1].request.body).toEqual({ a: 1 });
    repeated.forEach((r) => {
      expect(r.request.headers.get('Authorization')).toBe(`Bearer ${fresh}`);
      r.flush('ok');
    });
    expect(answers).toEqual(['ok', 'ok']);
  });

  it('refreshes before the request when the token is about to end', () => {
    storeSession(UserRole.Driver, makeToken(10));
    const fresh = makeToken(900);
    http.get(URL).subscribe();
    mock.expectNone(URL);
    answerRefresh(fresh);
    expect(mock.expectOne(URL).request.headers.get('Authorization')).toBe(`Bearer ${fresh}`);
  });

  it('gives the page the 401 and ends the session when the refresh is refused', () => {
    storeSession(UserRole.Driver);
    let status = 0;
    http.get(URL).subscribe({ error: (e) => (status = e.status) });
    mock.expectOne(URL).flush(null, unauthorized);
    refreshRequest().flush(null, unauthorized);
    expect(status).toBe(401);
    expect(auth.getSession()).toBeNull();
  });

  it('keeps the session when the refresh fails for another reason', () => {
    storeSession(UserRole.Driver);
    let status = 0;
    http.get(URL).subscribe({ error: (e) => (status = e.status) });
    mock.expectOne(URL).flush(null, unauthorized);
    refreshRequest().flush(null, { status: 503, statusText: 'x' });
    expect(status).toBe(503);
    expect(auth.getSession()).not.toBeNull();
  });

  it('repeats a request only once', () => {
    storeSession(UserRole.Driver);
    let status = 0;
    http.get(URL).subscribe({ error: (e) => (status = e.status) });
    mock.expectOne(URL).flush(null, unauthorized);
    answerRefresh(makeToken(900));
    mock.expectOne(URL).flush(null, unauthorized);
    expect(status).toBe(401);
  });

  it('leaves a wrong old password to the page', () => {
    storeSession(UserRole.Driver);
    let status = 0;
    http
      .put(`http://localhost:5000${AUTH_API.password}`, {})
      .subscribe({ error: (e) => (status = e.status) });
    mock.expectOne((r) => r.url.endsWith(AUTH_API.password)).flush(null, unauthorized);
    expect(status).toBe(401);
  });

  it('sends the cookie, but no token, when signing in', () => {
    storeSession(UserRole.Driver);
    http.post(`http://localhost:5000${AUTH_API.login}`, {}).subscribe();
    const { request } = mock.expectOne((r) => r.url.endsWith(AUTH_API.login));
    expect(request.withCredentials).toBe(true);
    expect(request.headers.has('Authorization')).toBe(false);
  });

  it('does not bring a session back when the user signs out during a refresh', () => {
    storeSession(UserRole.Driver, makeToken(10));
    http.get(URL).subscribe({ error: () => undefined });
    auth.clearSession();
    answerRefresh(makeToken(900));
    expect(auth.getSession()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });
});
