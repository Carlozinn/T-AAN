import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AdministradorService, CanalExterno, TipoCanal } from '@taan/comun/api';
import { Accion } from '../../compartido/accion';
import { ErrorCampo } from '../../compartido/error-campo';

const TIPOS: Record<TipoCanal, string> = {
  telefono: 'Teléfono',
  sitio_web: 'Sitio web',
  correo: 'Correo',
  otro: 'Otro',
};

/**
 * Canales oficiales de organizaciones externas (CU-20, RF-036): lo que ve el ciudadano cuando su
 * reporte se canaliza fuera de T’AAN. Solo las organizaciones «externa» tienen canales.
 */
@Component({
  selector: 'taan-canales',
  imports: [ReactiveFormsModule, ErrorCampo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Canales oficiales externos</h1>
    @if (accion.error(); as mensaje) {
      <p class="aviso-error" role="alert">{{ mensaje }}</p>
    }
    @if (accion.listo()) {
      <p class="aviso-exito" role="status">Cambios guardados.</p>
    }

    <section class="tarjeta seccion" aria-labelledby="titulo-form-canal">
      <h2 id="titulo-form-canal">{{ editando() ? 'Editar canal' : 'Nuevo canal' }}</h2>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
        <div class="rejilla">
          @if (!editando()) {
            <div class="campo">
              <label for="canal-org">Organización externa</label>
              <select id="canal-org" formControlName="organizacionId">
                <option value="">Elige una organización</option>
                @for (o of externas(); track o.id) {
                  <option [value]="o.id">{{ o.nombre }}</option>
                }
              </select>
              <taan-error-campo [control]="formulario.controls.organizacionId" />
            </div>
          }
          <div class="campo">
            <label for="canal-tipo">Tipo</label>
            <select id="canal-tipo" formControlName="tipo">
              @for (t of tipos; track t[0]) {
                <option [value]="t[0]">{{ t[1] }}</option>
              }
            </select>
          </div>
          <div class="campo">
            <label for="canal-valor">Teléfono, dirección o enlace</label>
            <input id="canal-valor" formControlName="valor" />
            <taan-error-campo [control]="formulario.controls.valor" />
          </div>
          <div class="campo">
            <label for="canal-fuente">Fuente de verificación</label>
            <input id="canal-fuente" formControlName="fuenteVerificacion" aria-describedby="canal-fuente-ayuda" />
            <p id="canal-fuente-ayuda" class="ayuda">Dónde se confirmó que el canal es oficial (p. ej. su sitio web).</p>
            <taan-error-campo [control]="formulario.controls.fuenteVerificacion" />
          </div>
        </div>
        <div class="acciones">
          <button class="boton" type="submit" [disabled]="accion.enviando()">{{ editando() ? 'Guardar cambios' : 'Registrar canal' }}</button>
          @if (editando()) {
            <button class="boton-secundario" type="button" (click)="nuevo()">Cancelar</button>
          }
        </div>
      </form>
    </section>

    <div class="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th scope="col">Organización</th>
            <th scope="col">Tipo</th>
            <th scope="col">Canal</th>
            <th scope="col">Fuente</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="ayuda">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (c of canales.value() ?? []; track c.id) {
            <tr>
              <td>{{ c.organizacion ?? nombreOrganizacion(c.organizacionId) }}</td>
              <td>{{ TIPOS[c.tipo] }}</td>
              <td>{{ c.valor }}</td>
              <td>{{ c.fuenteVerificacion }}</td>
              <td>{{ c.activo ? 'Activo' : 'Inactivo' }}</td>
              <td class="acciones">
                <button class="boton-enlace" type="button" (click)="editar(c)">Editar</button>
                <button class="boton-enlace" type="button" (click)="cambiarActivo(c)">{{ c.activo ? 'Desactivar' : 'Activar' }}</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6">No hay canales registrados.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Canales {
  private readonly api = inject(AdministradorService);
  protected readonly TIPOS = TIPOS;
  protected readonly tipos = Object.entries(TIPOS) as [TipoCanal, string][];
  protected readonly canales = rxResource({ stream: () => this.api.listarCanalesExternos() });
  private readonly organizaciones = rxResource({ stream: () => this.api.listarOrganizaciones() });
  protected readonly externas = computed(() =>
    (this.organizaciones.value() ?? []).filter((o) => o.nivelParticipacion === 'externa' && o.activa),
  );

  protected readonly editando = signal<CanalExterno | null>(null);
  protected readonly accion = new Accion();
  protected readonly formulario = inject(NonNullableFormBuilder).group({
    organizacionId: ['', Validators.required],
    tipo: ['telefono' as TipoCanal],
    valor: ['', [Validators.required, Validators.maxLength(255)]],
    fuenteVerificacion: ['', [Validators.required, Validators.maxLength(255)]],
  });

  protected nombreOrganizacion(id: number): string {
    return (this.organizaciones.value() ?? []).find((o) => o.id === id)?.nombre ?? `#${id}`;
  }

  protected editar(c: CanalExterno): void {
    this.editando.set(c);
    this.formulario.controls.organizacionId.disable();
    this.formulario.patchValue({ tipo: c.tipo, valor: c.valor, fuenteVerificacion: c.fuenteVerificacion });
  }

  protected nuevo(): void {
    this.editando.set(null);
    this.formulario.enable();
    this.formulario.reset();
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { organizacionId, tipo, valor, fuenteVerificacion } = this.formulario.getRawValue();
    const editando = this.editando();
    const peticion = editando
      ? this.api.actualizarCanalExterno(editando.id, { tipo, valor, fuenteVerificacion })
      : this.api.crearCanalExterno({ organizacionId: Number(organizacionId), tipo, valor, fuenteVerificacion });
    this.accion.ejecutar(peticion, this.formulario, () => {
      this.nuevo();
      this.canales.reload();
    });
  }

  protected cambiarActivo(c: CanalExterno): void {
    this.accion.ejecutar(this.api.actualizarCanalExterno(c.id, { activo: !c.activo }), null, () => this.canales.reload());
  }
}
