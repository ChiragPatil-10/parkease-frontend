import { TestBed } from '@angular/core/testing';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../models/auth/user-role.enum';

export { SESSION_STORAGE_KEY } from '../services/auth.service';

/** Builds an unsigned JWT-shaped string whose exp claim is `expiresInSeconds` from now. */
export function makeToken(expiresInSeconds: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return `${encode({ alg: 'none' })}.${encode({ exp })}.sig`;
}

/** Signs a user in. Call it after TestBed.configureTestingModule. */
export function storeSession(role: UserRole, accessToken = makeToken(3600), userId = '1'): void {
  TestBed.inject(AuthService).saveSession({
    accessToken,
    expiresAt: '2026-01-01T00:00:00Z',
    user: {
      userId,
      fullName: 'Test User',
      email: 'test@example.com',
      role,
      profilePicUrl: null,
    },
  });
}
