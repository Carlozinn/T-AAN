import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { EnvironmentProviders, InjectionToken, Injector, inject, makeEnvironmentProviders } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { BASE_PATH, Configuration } from '../api';
import { SesionService } from './sesion.service';

/** Qué hacer cuando la sesión terminó y no pudo renovarse (la web y la app navegan distinto). */
export const AL_EXPIRAR_SESION = new InjectionToken<() => void>('AL_EXPIRAR_SESION', {
  providedIn: 'root',
  factory: () => () => undefined,
});

/**
 * Cliente de la API de T'AAN. El token lo agrega el propio cliente generado, y solo en las
 * operaciones que el contrato protege con bearerAuth: los endpoints públicos (inicio de sesión,
 * refresco, registro) nunca lo reciben, porque el backend rechaza con 401 un token vencido aunque
 * el endpoint sea público.
 */
export function provideApiTaan(basePath: string): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: BASE_PATH, useValue: basePath },
    {
      provide: Configuration,
      useFactory: () => {
        // Se resuelve en cada petición: SesionService depende del propio cliente.
        const injector = inject(Injector);
        return new Configuration({
          basePath,
          credentials: { bearerAuth: () => injector.get(SesionService).sesion()?.accessToken },
        });
      },
    },
  ]);
}

/**
 * Ante un 401 de una operación protegida renueva la sesión con el refreshToken y la reintenta una
 * vez con el token nuevo; si no se puede renovar, avisa con AL_EXPIRAR_SESION. Las peticiones sin
 * token (públicas o externas) pasan sin cambios.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.headers.has('Authorization')) {
    return next(req);
  }
  const sesion = inject(SesionService);
  const alExpirar = inject(AL_EXPIRAR_SESION);

  return next(req).pipe(
    catchError((error) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !sesion.autenticado()) {
        return throwError(() => error);
      }
      return sesion.renovar().pipe(
        catchError(() => {
          if (!sesion.autenticado()) {
            alExpirar();
          }
          return throwError(() => error);
        }),
        switchMap((nueva) => next(req.clone({ setHeaders: { Authorization: `Bearer ${nueva.accessToken}` } }))),
      );
    }),
  );
};
