import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AjustesInstitucionalesService, CredencialTemporal, UsuarioInstitucional, UsuarioNuevo } from '@taan/comun/api';
import { Accion } from '../../../compartido/accion';
import { CredencialTemporalAviso } from '../../../compartido/credencial-temporal';
import { ErrorCampo } from '../../../compartido/error-campo';

const ROLES: Record<string, string> = {
  personal_area: 'Personal de área',
  coordinacion: 'Coordinación',
  administrador: 'Administrador',
};

/**
 * Personal de la organización (CU-12): alta con credencial temporal, cambio de área o rol,
 * desactivación y restablecimiento de la credencial cuando alguien olvida su contraseña.
 */
@Component({
  selector: 'taan-personal',
  imports: [ReactiveFormsModule, DatePipe, ErrorCampo, CredencialTemporalAviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (credencial(); as c) {
      <taan-credencial-temporal [credencial]="c" />
    }
    @if (accion.error(); as mensaje) {
      <p class="aviso-error" role="alert">{{ mensaje }}</p>
    }

    <section class="tarjeta seccion" aria-labelledby="titulo-form-personal">
      <h2 id="titulo-form-personal">{{ editando() ? 'Editar a ' + editando()!.nombre : 'Nueva cuenta de personal' }}</h2>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
        <div class="rejilla">
          <div class="campo">
            <label for="usuario-nombre">Nombre</label>
            <input id="usuario-nombre" formControlName="nombre" />
            <taan-error-campo [control]="formulario.controls.nombre" />
          </div>
          @if (!editando()) {
            <div class="campo">
              <label for="usuario-correo">Correo</label>
              <input id="usuario-correo" type="email" formControlName="correo" />
              <taan-error-campo [control]="formulario.controls.correo" />
            </div>
          }
          <div class="campo">
            <label for="usuario-rol">Rol</label>
            <select id="usuario-rol" formControlName="rol">
              <option value="personal_area">Personal de área</option>
              <option value="coordinacion">Coordinación</option>
            </select>
          </div>
          <div class="campo">
            <label for="usuario-area">Área</label>
            <select id="usuario-area" formControlName="areaId">
              <option value="">Sin área</option>
              @for (a of areasActivas(); track a.id) {
                <option [value]="a.id">{{ a.nombre }}</option>
              }
            </select>
            <taan-error-campo [control]="formulario.controls.areaId" />
          </div>
        </div>
        <div class="acciones">
          <button class="boton" type="submit" [disabled]="accion.enviando()">{{ editando() ? 'Guardar cambios' : 'Crear cuenta' }}</button>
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
            <th scope="col">Nombre</th>
            <th scope="col">Correo</th>
            <th scope="col">Rol</th>
            <th scope="col">Área</th>
            <th scope="col">Estado</th>
            <th scope="col">Último acceso</th>
            <th scope="col"><span class="ayuda">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (u of usuarios.value() ?? []; track u.id) {
            <tr>
              <td>{{ u.nombre }}</td>
              <td>{{ u.correo }}</td>
              <td>{{ ROLES[u.rol] }}</td>
              <td>{{ nombreArea(u.areaId) }}</td>
              <td>{{ u.activo ? 'Activa' : 'Desactivada' }}</td>
              <td>{{ u.ultimoAcceso ? (u.ultimoAcceso | date: 'short') : 'Nunca' }}</td>
              <td class="acciones">
                <button class="boton-enlace" type="button" (click)="editar(u)">Editar</button>
                <button class="boton-enlace" type="button" (click)="cambiarActivo(u)">{{ u.activo ? 'Desactivar' : 'Activar' }}</button>
                <button class="boton-enlace" type="button" (click)="restablecer(u)">Restablecer credencial</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Personal {
  private readonly api = inject(AjustesInstitucionalesService);
  protected readonly ROLES = ROLES;
  protected readonly usuarios = rxResource({ stream: () => this.api.listarUsuarios() });
  private readonly areas = rxResource({ stream: () => this.api.listarAreas() });
  protected readonly areasActivas = computed(() => (this.areas.value() ?? []).filter((a) => a.activa));

  protected readonly editando = signal<UsuarioInstitucional | null>(null);
  protected readonly credencial = signal<CredencialTemporal | null>(null);
  protected readonly accion = new Accion();

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    correo: ['', [Validators.required, Validators.email]],
    rol: ['personal_area' as UsuarioNuevo.RolEnum],
    areaId: [''],
  });

  constructor() {
    // El personal de área necesita un área (contrato: obligatoria si rol = personal_area).
    this.ajustarArea();
    this.formulario.controls.rol.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.ajustarArea());
  }

  protected nombreArea(id: number | null | undefined): string {
    return (this.areas.value() ?? []).find((a) => a.id === id)?.nombre ?? 'Sin área';
  }

  protected editar(usuario: UsuarioInstitucional): void {
    this.credencial.set(null);
    this.editando.set(usuario);
    this.formulario.controls.correo.disable();
    this.formulario.patchValue({
      nombre: usuario.nombre,
      rol: usuario.rol === 'coordinacion' ? 'coordinacion' : 'personal_area',
      areaId: usuario.areaId ? String(usuario.areaId) : '',
    });
  }

  protected nuevo(): void {
    this.editando.set(null);
    this.formulario.controls.correo.enable();
    this.formulario.reset();
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const areaId = v.areaId ? Number(v.areaId) : undefined;
    const editando = this.editando();
    if (editando) {
      this.accion.ejecutar(
        this.api.actualizarUsuario(editando.id, { nombre: v.nombre, rol: v.rol, areaId: areaId ?? null }),
        this.formulario,
        () => this.terminar(null),
      );
    } else {
      this.accion.ejecutar(
        this.api.crearUsuario({ nombre: v.nombre, correo: v.correo, rol: v.rol, areaId }),
        this.formulario,
        (credencial) => this.terminar(credencial),
      );
    }
  }

  protected cambiarActivo(usuario: UsuarioInstitucional): void {
    this.credencial.set(null);
    this.accion.ejecutar(this.api.actualizarUsuario(usuario.id, { activo: !usuario.activo }), null, () =>
      this.usuarios.reload(),
    );
  }

  protected restablecer(usuario: UsuarioInstitucional): void {
    this.accion.ejecutar(this.api.restablecerCredencialUsuario(usuario.id), null, (credencial) =>
      this.credencial.set(credencial),
    );
  }

  private terminar(credencial: CredencialTemporal | null): void {
    this.credencial.set(credencial);
    this.nuevo();
    this.usuarios.reload();
  }

  private ajustarArea(): void {
    const area = this.formulario.controls.areaId;
    area.setValidators(this.formulario.controls.rol.value === 'personal_area' ? Validators.required : null);
    area.updateValueAndValidity({ emitEvent: false });
  }
}
