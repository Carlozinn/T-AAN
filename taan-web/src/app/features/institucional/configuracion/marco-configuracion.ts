import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Configuración de la organización, solo para la coordinación (CU-12, CU-13, CU-22). */
@Component({
  selector: 'taan-marco-configuracion',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Configuración de la organización</h1>
    <nav class="pestanas" aria-label="Secciones de configuración">
      <a routerLink="areas" routerLinkActive="activo" ariaCurrentWhenActive="page">Áreas</a>
      <a routerLink="personal" routerLinkActive="activo" ariaCurrentWhenActive="page">Personal</a>
      <a routerLink="semaforo" routerLinkActive="activo" ariaCurrentWhenActive="page">Semáforo</a>
      <a routerLink="correspondencia" routerLinkActive="activo" ariaCurrentWhenActive="page">Correspondencia</a>
    </nav>
    <router-outlet />
  `,
  styles: `
    .pestanas { display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--color-borde); }
    .pestanas a { padding: 0.4rem 0; text-decoration: none; }
    .pestanas .activo { font-weight: 700; border-bottom: 3px solid var(--color-primario); }
  `,
})
export class MarcoConfiguracion {}
