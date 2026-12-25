import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../services/auth.service';

/** Keeps logged-in users off login/register pages by sending them to their role's home. */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const home = () => {
    const session = authService.getSession();
    return session
      ? router.createUrlTree([authService.resolvePostAuthRoute(session.user.role)])
      : true;
  };

  const session = authService.getSession();
  if ((session && authService.hasValidToken(session)) || !authService.mayHaveSession()) {
    return home();
  }
  return authService.restore().pipe(map((restored) => (restored ? home() : true)));
};
