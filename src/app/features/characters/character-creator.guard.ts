import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { LocalAccountService } from '../../core/profile/local-account.service';

/** Character records are account-scoped; never enter the creator without an active local session. */
export const characterCreatorSessionGuard: CanActivateFn = (_route, state) => {
  const accounts = inject(LocalAccountService);
  if (accounts.signedIn) return true;
  return inject(Router).createUrlTree(['/'], { queryParams: { returnTo: state.url } });
};
