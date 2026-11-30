import { Routes } from '@angular/router';

import { ciudadanoGuard } from './core/ciudadano.guard';

export const routes: Routes = [
  { path: 'acceso', loadComponent: () => import('./paginas/acceso/acceso').then((m) => m.Acceso) },
  { path: 'registro', loadComponent: () => import('./paginas/registro/registro').then((m) => m.Registro) },
  { path: 'recuperacion', loadComponent: () => import('./paginas/recuperacion/recuperacion').then((m) => m.Recuperacion) },
  {
    path: '',
    canActivate: [ciudadanoGuard],
    loadComponent: () => import('./paginas/pestanas/pestanas').then((m) => m.Pestanas),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'reportar' },
      { path: 'reportar', loadComponent: () => import('./paginas/reportar/reportar').then((m) => m.Reportar) },
      { path: 'mis-reportes', loadComponent: () => import('./paginas/mis-reportes/mis-reportes').then((m) => m.MisReportes) },
      {
        // También es el destino de los enlaces que llegan por correo.
        path: 'mis-reportes/:folio',
        loadComponent: () => import('./paginas/detalle-reporte/detalle-reporte').then((m) => m.DetalleReporte),
      },
      { path: 'perfil', loadComponent: () => import('./paginas/perfil/perfil').then((m) => m.Perfil) },
    ],
  },
  { path: '**', redirectTo: '' },
];
