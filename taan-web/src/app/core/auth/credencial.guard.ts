import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';

import { SesionService } from '@taan/comun/sesion/sesion.service';

/**
 * Con una credencial temporal (requiereCambioPassword) solo se permite la pantalla para
 * cambiarla (CU-04, RF-003). Comodidad de interfaz: el backend no bloquea los demás endpoints.
 */
export function credencialGuard(rutaPassword: string): CanActivateChildFn {
  return () =>
    inject(SesionService).sesion()?.requiereCambioPassword ? inject(Router).createUrlTree([rutaPassword]) : true;
}
