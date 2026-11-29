import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AdministradorService, CredencialTemporal, NivelParticipacion, Organizacion } from '@taan/comun/api';
import { Accion } from '../../compartido/accion';
import { CredencialTemporalAviso } from '../../compartido/credencial-temporal';
import { ErrorCampo } from '../../compartido/error-campo';

export const NIVELES: Record<NivelParticipacion, string> = {
  integrada: 'Integrada (atiende en T’AAN)',
  conectada: 'Conectada (posterior al MVP)',
  externa: 'Externa (canales oficiales)',
};

/**
 * Organizaciones (CU-11): alta, nivel de participación, plazo de reapertura, desactivación,
 * cuenta inicial de coordinación y carga de la plantilla municipal (CU-22, paso 1).
 */
@Component({
  selector: 'taan-organizaciones',
  imports: [ReactiveFormsModule, ErrorCampo, CredencialTemporalAviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Organizaciones</h1>
    @if (credencial(); as c) {
      <taan-credencial-temporal [credencial]="c" />
    }
    @if (accion.error(); as mensaje) {
      <p class="aviso-error" role="alert">{{ mensaje }}</p>
    }
    @if (exito(); as mensaje) {
      <p class="aviso-exito" role="status">{{ mensaje }}</p>
    }

    <section class="tarjeta seccion" aria-labelledby="titulo-form-org">
      <h2 id="titulo-form-org">{{ editando() ? 'Editar ' + editando()!.nombre : 'Nueva organización' }}</h2>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
        <div class="rejilla">
          <div class="campo">
            <label for="org-nombre">Nombre</label>
            <input id="org-nombre" formControlName="nombre" />
            <taan-error-campo [control]="formulario.controls.nombre" />
          </div>
          <div class="campo">
            <label for="org-nivel">Nivel de participación</label>
            <select id="org-nivel" formControlName="nivelParticipacion">
              <option value="integrada">{{ NIVELES.integrada }}</option>
              <option value="externa">{{ NIVELES.externa }}</option>
            </select>
          </div>
          <div class="campo">
            <label for="org-plazo">Días para reabrir un reporte resuelto</label>
            <input id="org-plazo" type="number" min="1" formControlName="plazoReaperturaDias" />
            <taan-error-campo [control]="formulario.controls.plazoReaperturaDias" />
          </div>
        </div>
        <div class="acciones">
          <button class="boton" type="submit" [disabled]="accion.enviando()">{{ editando() ? 'Guardar cambios' : 'Registrar organización' }}</button>
          @if (editando()) {
            <button class="boton-secundario" type="button" (click)="nueva()">Cancelar</button>
          }
        </div>
      </form>
    </section>

    @if (coordinacionPara(); as org) {
      <section class="tarjeta seccion" aria-labelledby="titulo-coord">
        <h2 id="titulo-coord">Cuenta de coordinación para {{ org.nombre }}</h2>
        <form [formGroup]="coordinacion" (ngSubmit)="crearCoordinacion(org)" novalidate>
          <div class="rejilla">
            <div class="campo">
              <label for="coord-nombre">Nombre</label>
              <input id="coord-nombre" formControlName="nombre" />
              <taan-error-campo [control]="coordinacion.controls.nombre" />
            </div>
            <div class="campo">
              <label for="coord-correo">Correo</label>
              <input id="coord-correo" type="email" formControlName="correo" />
              <taan-error-campo [control]="coordinacion.controls.correo" />
            </div>
          </div>
          <div class="acciones">
            <button class="boton" type="submit" [disabled]="accion.enviando()">Crear cuenta</button>
            <button class="boton-secundario" type="button" (click)="coordinacionPara.set(null)">Cancelar</button>
          </div>
        </form>
      </section>
    }

    <div class="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th scope="col">Organización</th>
            <th scope="col">Nivel</th>
            <th scope="col">Plazo de reapertura</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="ayuda">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (o of organizaciones.value() ?? []; track o.id) {
            <tr>
              <td>{{ o.nombre }}</td>
              <td>{{ NIVELES[o.nivelParticipacion] }}</td>
              <td>{{ o.plazoReaperturaDias }} días</td>
              <td>{{ o.activa ? 'Activa' : 'Inactiva' }}</td>
              <td class="acciones">
                <button class="boton-enlace" type="button" (click)="editar(o)">Editar</button>
                <button class="boton-enlace" type="button" (click)="cambiarActiva(o)">{{ o.activa ? 'Desactivar' : 'Activar' }}</button>
                @if (o.nivelParticipacion === 'integrada') {
                  <button class="boton-enlace" type="button" (click)="abrirCoordinacion(o)">Crear coordinación</button>
                  <button class="boton-enlace" type="button" (click)="aplicarPlantilla(o)">Cargar plantilla municipal</button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Organizaciones {
  private readonly api = inject(AdministradorService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly NIVELES = NIVELES;
  protected readonly organizaciones = rxResource({ stream: () => this.api.listarOrganizaciones() });

  protected readonly editando = signal<Organizacion | null>(null);
  protected readonly coordinacionPara = signal<Organizacion | null>(null);
  protected readonly credencial = signal<CredencialTemporal | null>(null);
  protected readonly exito = signal<string | null>(null);
  protected readonly accion = new Accion();

  protected readonly formulario = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    nivelParticipacion: ['integrada' as NivelParticipacion],
    plazoReaperturaDias: [7, [Validators.required, Validators.min(1)]],
  });
  protected readonly coordinacion = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    correo: ['', [Validators.required, Validators.email]],
  });

  protected editar(o: Organizacion): void {
    this.limpiarAvisos();
    this.editando.set(o);
    this.formulario.reset({ nombre: o.nombre, nivelParticipacion: o.nivelParticipacion, plazoReaperturaDias: o.plazoReaperturaDias });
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
    this.limpiarAvisos();
    const v = this.formulario.getRawValue();
    const editando = this.editando();
    const peticion = editando ? this.api.actualizarOrganizacion(editando.id, v) : this.api.crearOrganizacion(v);
    this.accion.ejecutar(peticion, this.formulario, () => {
      this.exito.set('Organización guardada.');
      this.nueva();
      this.organizaciones.reload();
    });
  }

  protected cambiarActiva(o: Organizacion): void {
    this.limpiarAvisos();
    this.accion.ejecutar(this.api.actualizarOrganizacion(o.id, { activa: !o.activa }), null, () =>
      this.organizaciones.reload(),
    );
  }

  protected abrirCoordinacion(o: Organizacion): void {
    this.limpiarAvisos();
    this.coordinacionPara.set(o);
    this.coordinacion.reset();
  }

  protected crearCoordinacion(o: Organizacion): void {
    if (this.coordinacion.invalid) {
      this.coordinacion.markAllAsTouched();
      return;
    }
    this.accion.ejecutar(this.api.crearCuentaCoordinacion(o.id, this.coordinacion.getRawValue()), this.coordinacion, (c) => {
      this.coordinacionPara.set(null);
      this.credencial.set(c);
    });
  }

  protected aplicarPlantilla(o: Organizacion): void {
    this.limpiarAvisos();
    this.accion.ejecutar(this.api.aplicarPlantilla(o.id), null, (areas) =>
      this.exito.set(`Plantilla cargada en ${o.nombre}: ${areas.length} área(s) creadas con su correspondencia.`),
    );
  }

  private limpiarAvisos(): void {
    this.credencial.set(null);
    this.exito.set(null);
  }
}
