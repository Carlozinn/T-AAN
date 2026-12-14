import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Rol } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { Logo } from '@taan/comun/ui/logo';

interface Enlace {
  ruta: string;
  texto: string;
}

const ENLACES: Partial<Record<Rol, Enlace[]>> = {
  personal_area: [
    { ruta: '/institucional/bandeja', texto: 'Bandeja' },
    { ruta: '/institucional/estadisticas', texto: 'Estadísticas' },
  ],
  coordinacion: [
    { ruta: '/institucional/bandeja', texto: 'Bandeja' },
    { ruta: '/institucional/estadisticas', texto: 'Estadísticas' },
    { ruta: '/institucional/configuracion', texto: 'Configuración' },
  ],
  administrador: [
    { ruta: '/admin/organizaciones', texto: 'Organizaciones' },
    { ruta: '/admin/plantilla', texto: 'Plantilla' },
    { ruta: '/admin/categorias', texto: 'Categorías' },
    { ruta: '/admin/zonas', texto: 'Zonas' },
    { ruta: '/admin/reglas', texto: 'Reglas' },
    { ruta: '/admin/canales', texto: 'Canales externos' },
    { ruta: '/admin/senalamientos', texto: 'Señalamientos' },
  ],
};

/** Marco del panel institucional y de la consola del administrador: navegación según el rol. */
@Component({
  selector: 'taan-marco-institucional',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="barra">
      <span class="marca">
        <a [routerLink]="inicio()"><taan-logo variante="encabezado" /></a>
        {{ titulo() }}
      </span>
      <nav aria-label="Principal">
        @if (!requiereCambio()) {
          @for (enlace of enlaces(); track enlace.ruta) {
            <a [routerLink]="enlace.ruta" routerLinkActive="activo" ariaCurrentWhenActive="page">{{ enlace.texto }}</a>
          }
        }
        <button class="boton-secundario" type="button" (click)="salir()">Salir</button>
      </nav>
    </header>
    <main class="contenedor-ancho">
      <router-outlet />
    </main>
  `,
  styles: `
    .barra { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; justify-content: space-between;
      padding: 0.75rem 1rem; background: var(--color-superficie); border-bottom: 1px solid var(--color-borde); }
    .marca { display: flex; align-items: center; gap: 0.75rem; font-weight: 700; font-size: 1.15rem; }
    nav { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
    .activo { font-weight: 700; }
  `,
})
export class MarcoInstitucional {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly enlaces = computed(() => ENLACES[this.sesion.rol() ?? 'ciudadano'] ?? []);
  protected readonly titulo = computed(() =>
    this.sesion.rol() === 'administrador' ? 'Administración' : 'Panel institucional',
  );
  protected readonly inicio = computed(() => (this.sesion.rol() === 'administrador' ? '/admin' : '/institucional'));
  protected readonly requiereCambio = computed(() => !!this.sesion.sesion()?.requiereCambioPassword);

  protected salir(): void {
    this.sesion.salir().subscribe(() => this.router.navigate(['/institucional/acceso']));
  }
}
