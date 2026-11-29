import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';

import { AjustesInstitucionalesService, EstadoReporte, TiempoObjetivo } from '@taan/comun/api';
import { ESTADOS } from '@taan/comun/textos/catalogos';
import { Accion } from '../../../compartido/accion';

/** Únicos estados con tiempo objetivo según el contrato. */
const CONFIGURABLES = ['recibido', 'validado', 'asignado', 'en_atencion', 'reabierto'] as const satisfies EstadoReporte[];

type Fila = FormGroup<{ amarillo: FormControl<number | null>; rojo: FormControl<number | null> }>;

/** Ambos vacíos (sin semáforo) o ambos con rojo mayor que amarillo. */
function filaValida(fila: AbstractControl): ValidationErrors | null {
  const { amarillo, rojo } = fila.value as { amarillo: number | null; rojo: number | null };
  if (amarillo == null && rojo == null) {
    return null;
  }
  if (amarillo == null || rojo == null) {
    return { incompleta: true };
  }
  return rojo > amarillo ? null : { orden: true };
}

/**
 * Tiempos objetivo del semáforo por estado (RF-041). La lista reemplaza la configuración:
 * un estado sin horas queda «sin tiempo objetivo». El semáforo es informativo.
 */
@Component({
  selector: 'taan-semaforo-config',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="tarjeta">
      <h2>Tiempos objetivo del semáforo</h2>
      <p class="ayuda">
        Horas desde el último cambio de estado. Antes de «Por vencer» el reporte está «En tiempo»; desde «Atrasado»,
        aparece en rojo. Deja ambos vacíos para no medir ese estado.
      </p>
      @if (accion.listo()) {
        <p class="aviso-exito" role="status">Semáforo actualizado.</p>
      }
      @if (accion.error(); as mensaje) {
        <p class="aviso-error" role="alert">{{ mensaje }}</p>
      }
      <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
        <div class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th scope="col">Estado</th>
                <th scope="col">Por vencer desde (horas)</th>
                <th scope="col">Atrasado desde (horas)</th>
              </tr>
            </thead>
            <tbody>
              @for (estado of estados; track estado) {
                <tr [formGroupName]="estado">
                  <th scope="row">{{ ESTADOS[estado] }}</th>
                  <td>
                    <input type="number" min="1" formControlName="amarillo" [attr.aria-label]="'Por vencer, ' + ESTADOS[estado]" />
                  </td>
                  <td>
                    <input type="number" min="2" formControlName="rojo" [attr.aria-label]="'Atrasado, ' + ESTADOS[estado]" />
                    @if (formulario.controls[estado].errors?.['orden']) {
                      <span class="error-campo">Debe ser mayor que «Por vencer».</span>
                    }
                    @if (formulario.controls[estado].errors?.['incompleta']) {
                      <span class="error-campo">Llena ambas horas o deja las dos vacías.</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="acciones">
          <button class="boton" type="submit" [disabled]="accion.enviando()">Guardar semáforo</button>
        </div>
      </form>
    </section>
  `,
})
export class SemaforoConfig {
  private readonly api = inject(AjustesInstitucionalesService);
  protected readonly ESTADOS = ESTADOS;
  protected readonly estados = CONFIGURABLES;
  protected readonly accion = new Accion();
  private readonly actual = rxResource({ stream: () => this.api.obtenerSemaforo() });

  protected readonly formulario = new FormGroup(
    Object.fromEntries(
      CONFIGURABLES.map((estado) => [
        estado,
        new FormGroup(
          { amarillo: new FormControl<number | null>(null, Validators.min(1)), rojo: new FormControl<number | null>(null) },
          filaValida,
        ),
      ]),
    ) as Record<(typeof CONFIGURABLES)[number], Fila>,
  );

  constructor() {
    effect(() => {
      if (this.actual.hasValue()) {
        this.llenar(this.actual.value());
      }
    });
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const lista: TiempoObjetivo[] = CONFIGURABLES.flatMap((estado) => {
      const { amarillo, rojo } = this.formulario.controls[estado].getRawValue();
      return amarillo != null && rojo != null ? [{ estado, horasAmarillo: amarillo, horasRojo: rojo }] : [];
    });
    this.accion.ejecutar(this.api.configurarSemaforo(lista), null, (guardado) => this.llenar(guardado));
  }

  private llenar(tiempos: TiempoObjetivo[]): void {
    for (const estado of CONFIGURABLES) {
      const t = tiempos.find((x) => x.estado === estado);
      this.formulario.controls[estado].setValue({ amarillo: t?.horasAmarillo ?? null, rojo: t?.horasRojo ?? null });
    }
  }
}
