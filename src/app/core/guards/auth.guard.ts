import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const session = authService.getSession();
  if (session && authService.hasValidToken(session)) {
    return true;
  }

  const toLogin = router.createUrlTree(['/login']);
  if (!authService.mayHaveSession()) {
    return toLogin;
  }
  return authService.restore().pipe(map((restored) => restored || toLogin));
};
