import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormRecord, ReactiveFormsModule } from '@angular/forms';

import { AjustesInstitucionalesService, Correspondencia as Fila } from '@taan/comun/api';
import { Accion } from '../../../compartido/accion';

const ORIGENES: Record<Fila.OrigenEnum, string> = {
  plantilla: 'Plantilla',
  ia: 'Propuesta de la IA (sin confirmar)',
  coordinacion: 'Coordinación',
};

/**
 * Correspondencia categoría → área (CU-22). La IA puede proponerla a partir de las funciones de
 * las áreas, pero nada se activa hasta que la coordinación la confirma (CU-22 EX-03).
 */
@Component({
  selector: 'taan-correspondencia',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="tarjeta">
      <h2>Correspondencia categoría → área</h2>
      <p class="ayuda">
        Define qué área atiende cada categoría. Puedes pedir una propuesta a la IA con base en las funciones de las
        áreas; revísala y confírmala para que se aplique.
      </p>
      @if (propuesta.error() || confirmacion.error(); as mensaje) {
        <p class="aviso-error" role="alert">{{ mensaje }}</p>
      }
      @if (hayPropuesta()) {
        <p class="aviso" role="status">La propuesta de la IA aún no se aplica: revísala y confirma.</p>
      }
      @if (confirmacion.listo()) {
        <p class="aviso-exito" role="status">Correspondencia confirmada.</p>
      }
      <form [formGroup]="formulario" (ngSubmit)="confirmar()">
        <div class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th scope="col">Categoría</th>
                <th scope="col">Área</th>
                <th scope="col">Origen</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of filas(); track fila.categoriaId) {
                <tr>
                  <th scope="row">{{ fila.categoria }}</th>
                  <td>
                    <select [formControlName]="clave(fila.categoriaId)" [attr.aria-label]="'Área para ' + fila.categoria">
                      <option value="">Sin área</option>
                      @for (a of areas(); track a.id) {
                        <option [value]="a.id">{{ a.nombre }}</option>
                      }
                    </select>
                  </td>
                  <td>{{ ORIGENES[fila.origen] }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="acciones">
          <button class="boton-secundario" type="button" [disabled]="propuesta.enviando()" (click)="proponer()">
            {{ propuesta.enviando() ? 'Consultando a la IA…' : 'Pedir propuesta a la IA' }}
          </button>
          <button class="boton" type="submit" [disabled]="confirmacion.enviando()">Confirmar correspondencia</button>
        </div>
      </form>
    </section>
  `,
})
export class Correspondencia {
  private readonly api = inject(AjustesInstitucionalesService);
  protected readonly ORIGENES = ORIGENES;
  private readonly vigente = rxResource({ stream: () => this.api.obtenerCorrespondencia() });
  private readonly todasLasAreas = rxResource({ stream: () => this.api.listarAreas() });
  protected readonly areas = computed(() => (this.todasLasAreas.value() ?? []).filter((a) => a.activa));

  protected readonly filas = signal<Fila[]>([]);
  protected readonly hayPropuesta = computed(() => this.filas().some((f) => f.origen === 'ia'));
  protected readonly formulario = new FormRecord<FormControl<string>>({});
  protected readonly propuesta = new Accion();
  protected readonly confirmacion = new Accion();

  constructor() {
    effect(() => {
      if (this.vigente.hasValue()) {
        this.mostrar(this.vigente.value());
      }
    });
  }

  protected clave(categoriaId: number): string {
    return String(categoriaId);
  }

  protected proponer(): void {
    this.confirmacion.limpiar();
    this.propuesta.ejecutar(this.api.proponerCorrespondencia(), null, (propuesta) => this.mostrar(propuesta));
  }

  protected confirmar(): void {
    const elementos = this.filas().map((f) => {
      const area = this.formulario.controls[this.clave(f.categoriaId)].value;
      return { categoriaId: f.categoriaId, areaId: area ? Number(area) : null };
    });
    this.propuesta.limpiar();
    this.confirmacion.ejecutar(this.api.confirmarCorrespondencia({ elementos }), null, (vigente) => this.mostrar(vigente));
  }

  private mostrar(filas: Fila[]): void {
    for (const fila of filas) {
      const valor = fila.areaId ? String(fila.areaId) : '';
      const control = this.formulario.controls[this.clave(fila.categoriaId)];
      if (control) {
        control.setValue(valor);
      } else {
        this.formulario.addControl(this.clave(fila.categoriaId), new FormControl(valor, { nonNullable: true }));
      }
    }
    this.filas.set(filas);
  }
}
