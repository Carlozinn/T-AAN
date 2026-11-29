import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { AdministradorService } from '@taan/comun/api';

/** Plantilla municipal (CU-22): áreas estándar y sus categorías; se carga desde «Organizaciones». */
@Component({
  selector: 'taan-plantilla',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Plantilla municipal</h1>
    <p class="ayuda">Áreas estándar que se crean al cargar la plantilla en una organización integrada, con su correspondencia de categorías.</p>
    <div class="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th scope="col">Área</th>
            <th scope="col">Descripción</th>
            <th scope="col">Categorías</th>
          </tr>
        </thead>
        <tbody>
          @for (area of plantilla.value() ?? []; track area.nombre) {
            <tr>
              <td>{{ area.nombre }}</td>
              <td>{{ area.descripcion ?? '' }}</td>
              <td>{{ area.categorias.join(', ') }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Plantilla {
  private readonly api = inject(AdministradorService);
  protected readonly plantilla = rxResource({ stream: () => this.api.obtenerPlantilla() });
}
