import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AjustesInstitucionalesService, Area } from '@taan/comun/api';
import { Accion } from '../../../compartido/accion';
import { ErrorCampo } from '../../../compartido/error-campo';

/**
 * Áreas de la organización (CU-12): nombre, contacto público y funciones. Las funciones son la
 * base de la propuesta de correspondencia de la IA (CU-22).
 */
@Component({
  selector: 'taan-areas',
  imports: [ReactiveFormsModule, ErrorCampo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (accion.error(); as mensaje) {
      <p class="aviso-error" role="alert">{{ mensaje }}</p>
    }
    @if (accion.listo()) {
      <p class="aviso-exito" role="status">Cambios guardados.</p>
    }

    <section class="tarjeta seccion" aria-labelledby="titulo-form-area">
      <h2 id="titulo-form-area">{{ editando() ? 'Editar ' + editando()!.nombre : 'Nueva área' }}</h2>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
        <div class="rejilla">
          <div class="campo">
            <label for="area-nombre">Nombre</label>
            <input id="area-nombre" formControlName="nombre" aria-describedby="area-nombre-error" />
            <taan-error-campo id="area-nombre-error" [control]="formulario.controls.nombre" />
          </div>
          <div class="campo">
            <label for="area-telefono">Teléfono público</label>
            <input id="area-telefono" type="tel" formControlName="telefonoPublico" />
            <taan-error-campo [control]="formulario.controls.telefonoPublico" />
          </div>
          <div class="campo">
            <label for="area-correo">Correo público</label>
            <input id="area-correo" type="email" formControlName="correoPublico" />
            <taan-error-campo [control]="formulario.controls.correoPublico" />
          </div>
        </div>
        <div class="campo">
          <label for="area-funciones">Funciones</label>
          <textarea id="area-funciones" rows="3" formControlName="funciones" aria-describedby="area-funciones-ayuda"></textarea>
          <p id="area-funciones-ayuda" class="ayuda">Qué problemas atiende el área. La IA las usa para proponer la correspondencia.</p>
          <taan-error-campo [control]="formulario.controls.funciones" />
        </div>
        <div class="acciones">
          <button class="boton" type="submit" [disabled]="accion.enviando()">{{ editando() ? 'Guardar cambios' : 'Crear área' }}</button>
          @if (editando()) {
            <button class="boton-secundario" type="button" (click)="nueva()">Cancelar</button>
          }
        </div>
      </form>
    </section>

    <div class="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th scope="col">Área</th>
            <th scope="col">Contacto público</th>
            <th scope="col">Funciones</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="ayuda">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (area of areas.value() ?? []; track area.id) {
            <tr>
              <td>{{ area.nombre }}</td>
              <td>{{ area.telefonoPublico ?? '' }} {{ area.correoPublico ?? '' }}</td>
              <td>{{ area.funciones ?? 'Sin funciones' }}</td>
              <td>{{ area.activa ? 'Activa' : 'Inactiva' }}</td>
              <td class="acciones">
                <button class="boton-enlace" type="button" (click)="editar(area)">Editar</button>
                <button class="boton-enlace" type="button" (click)="cambiarActiva(area)">
                  {{ area.activa ? 'Desactivar' : 'Activar' }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Areas {
  private readonly api = inject(AjustesInstitucionalesService);
  protected readonly areas = rxResource({ stream: () => this.api.listarAreas() });
  protected readonly editando = signal<Area | null>(null);
  protected readonly accion = new Accion();

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    telefonoPublico: ['', Validators.maxLength(20)],
    correoPublico: ['', Validators.email],
    funciones: ['', Validators.maxLength(1000)],
  });

  protected editar(area: Area): void {
    this.editando.set(area);
    this.formulario.reset({
      nombre: area.nombre,
      telefonoPublico: area.telefonoPublico ?? '',
      correoPublico: area.correoPublico ?? '',
      funciones: area.funciones ?? '',
    });
  }

  protected nueva(): void {
    this.editando.set(null);
    this.formulario.reset();
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const editando = this.editando();
    const peticion = editando
      ? // El backend interpreta null como «sin cambio» y la cadena vacía como «borrar el dato».
        this.api.actualizarArea(editando.id, v)
      : this.api.crearArea({
          nombre: v.nombre,
          telefonoPublico: v.telefonoPublico || undefined,
          correoPublico: v.correoPublico || undefined,
          funciones: v.funciones || undefined,
        });
    this.accion.ejecutar(peticion, this.formulario, () => {
      this.nueva();
      this.areas.reload();
    });
  }

  protected cambiarActiva(area: Area): void {
    this.accion.ejecutar(this.api.actualizarArea(area.id, { activa: !area.activa }), null, () => this.areas.reload());
  }
}
