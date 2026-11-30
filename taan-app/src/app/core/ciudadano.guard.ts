import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { SesionService } from '@taan/comun/sesion/sesion.service';

/** La app es solo para ciudadanos (comodidad de interfaz: los permisos los decide el backend). */
export const ciudadanoGuard: CanActivateFn = () =>
  inject(SesionService).rol() === 'ciudadano' ? true : inject(Router).createUrlTree(['/acceso']);
