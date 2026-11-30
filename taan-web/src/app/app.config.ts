import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeEsMx from '@angular/common/locales/es-MX';
import { ApplicationConfig, LOCALE_ID, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';

import { AL_EXPIRAR_SESION, authInterceptor, provideApiTaan } from '@taan/comun/sesion/auth.interceptor';
import { TURNSTILE_SITE_KEY } from '@taan/comun/ui/captcha';
import { environment } from '../environments/environment';
import { rutaDeAcceso } from './core/auth/rutas-acceso';
import { routes } from './app.routes';

registerLocaleData(localeEsMx);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideApiTaan(environment.apiUrl),
    { provide: LOCALE_ID, useValue: 'es-MX' },
    { provide: TURNSTILE_SITE_KEY, useValue: environment.turnstileSiteKey },
    {
      provide: AL_EXPIRAR_SESION,
      useFactory: () => {
        const router = inject(Router);
        return () => router.navigate([rutaDeAcceso(router.url)], { queryParams: { volver: router.url } });
      },
    },
  ],
};
