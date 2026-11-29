import { Routes } from '@angular/router';

import { MarcoInstitucional } from '../../compartido/marco-institucional';
import { credencialGuard } from '../../core/auth/credencial.guard';
import { rolGuard } from '../../core/auth/rol.guard';

/**
 * Panel institucional (personal de área y coordinación). /institucional/acceso es público; lo demás
 * exige el rol y, con credencial temporal, solo permite cambiar la contraseña.
 */
export const INSTITUCIONAL_ROUTES: Routes = [
  {
    path: 'acceso',
    title: 'Acceso institucional · T’AAN',
    data: { institucional: true },
    loadComponent: () => import('../publico/acceso/acceso').then((m) => m.Acceso),
  },
  {
    path: '',
    component: MarcoInstitucional,
    canActivate: [rolGuard('personal_area', 'coordinacion')],
    children: [
      {
        path: 'password',
        title: 'Cambiar contraseña · T’AAN',
        loadComponent: () => import('./cambio-password/cambio-password').then((m) => m.CambioPassword),
      },
      {
        path: '',
        canActivateChild: [credencialGuard('/institucional/password')],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'bandeja' },
          {
            path: 'bandeja',
            title: 'Bandeja · T’AAN',
            loadComponent: () => import('./bandeja/bandeja').then((m) => m.Bandeja),
          },
          {
            path: 'reportes/:folio',
            title: 'Reporte · T’AAN',
            loadComponent: () => import('./detalle-reporte/detalle-institucional').then((m) => m.DetalleInstitucional),
          },
          {
            path: 'estadisticas',
            title: 'Estadísticas · T’AAN',
            loadComponent: () => import('./estadisticas/estadisticas').then((m) => m.Estadisticas),
          },
          {
            path: 'configuracion',
            canActivate: [rolGuard('coordinacion')],
            loadComponent: () => import('./configuracion/marco-configuracion').then((m) => m.MarcoConfiguracion),
            children: [
              { path: '', pathMatch: 'full', redirectTo: 'areas' },
              {
                path: 'areas',
                title: 'Áreas · T’AAN',
                loadComponent: () => import('./configuracion/areas').then((m) => m.Areas),
              },
              {
                path: 'personal',
                title: 'Personal · T’AAN',
                loadComponent: () => import('./configuracion/personal').then((m) => m.Personal),
              },
              {
                path: 'semaforo',
                title: 'Semáforo · T’AAN',
                loadComponent: () => import('./configuracion/semaforo-config').then((m) => m.SemaforoConfig),
              },
              {
                path: 'correspondencia',
                title: 'Correspondencia · T’AAN',
                loadComponent: () => import('./configuracion/correspondencia').then((m) => m.Correspondencia),
              },
            ],
          },
        ],
      },
    ],
  },
];
