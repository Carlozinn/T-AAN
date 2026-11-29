import { Routes } from '@angular/router';

import { MarcoInstitucional } from '../../compartido/marco-institucional';
import { credencialGuard } from '../../core/auth/credencial.guard';

/**
 * Consola de administración técnica (el rol se exige en app.routes). Con credencial temporal solo
 * se permite cambiar la contraseña. Organizaciones, plantilla, categorías, zonas, reglas, canales
 * externos y señalamientos (CU-11, CU-14, CU-15, CU-16, CU-20, CU-22, CU-26).
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: MarcoInstitucional,
    children: [
      {
        path: 'password',
        title: 'Cambiar contraseña · T’AAN',
        loadComponent: () => import('../institucional/cambio-password/cambio-password').then((m) => m.CambioPassword),
      },
      {
        path: '',
        canActivateChild: [credencialGuard('/admin/password')],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'organizaciones' },
          {
            path: 'organizaciones',
            title: 'Organizaciones · T’AAN',
            loadComponent: () => import('./organizaciones').then((m) => m.Organizaciones),
          },
          { path: 'plantilla', title: 'Plantilla · T’AAN', loadComponent: () => import('./plantilla').then((m) => m.Plantilla) },
          { path: 'categorias', title: 'Categorías · T’AAN', loadComponent: () => import('./categorias').then((m) => m.Categorias) },
          { path: 'zonas', title: 'Zonas · T’AAN', loadComponent: () => import('./zonas/zonas').then((m) => m.Zonas) },
          { path: 'reglas', title: 'Reglas · T’AAN', loadComponent: () => import('./reglas').then((m) => m.Reglas) },
          { path: 'canales', title: 'Canales externos · T’AAN', loadComponent: () => import('./canales').then((m) => m.Canales) },
          {
            path: 'senalamientos',
            title: 'Señalamientos · T’AAN',
            loadComponent: () => import('./senalamientos').then((m) => m.Senalamientos),
          },
        ],
      },
    ],
  },
];
