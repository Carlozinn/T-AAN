import { LOCALE_ID, computed, effect, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, Validators } from '@angular/forms';

import { CuentaCiudadanaService } from '../api';
import { SesionService } from '../sesion/sesion.service';
import { Accion } from '../ui/accion';
import { PerfilCiudadano, describirSuspension } from './perfil-ciudadano';
import { distintaDe } from './validadores';

const CONFIRMACION = 'ELIMINAR';

/**
 * Perfil ciudadano (CU-25), igual en la web y en la app: corregir nombre, teléfono y avisos por
 * correo, ver el estado de la cuenta, cambiar la contraseña (solo cuentas de correo) y eliminar la
 * cuenta escribiendo ELIMINAR. Se crea en un inicializador de campo del componente.
 */
export class EdicionPerfil {
  private readonly api = inject(CuentaCiudadanaService);
  private readonly sesion = inject(SesionService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly locale = inject(LOCALE_ID);
  readonly perfil = inject(PerfilCiudadano);

  readonly datos = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    telefono: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
    avisosCorreo: [false],
  });
  readonly password = this.fb.group({
    passwordActual: ['', Validators.required],
    nuevaPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), distintaDe('passwordActual')]],
  });
  readonly eliminacion = this.fb.group({
    confirmacion: ['', [Validators.required, (c: AbstractControl) => (c.value === CONFIRMACION ? null : { confirmacion: true })]],
  });

  readonly guardado = new Accion();
  readonly cambioPassword = new Accion();
  readonly baja = new Accion();
  readonly confirmandoBaja = signal(false);

  readonly suspension = computed(() => describirSuspension(this.perfil.perfil(), this.locale));

  /** @param alEliminar se llama cuando la cuenta ya se eliminó y la sesión se descartó. */
  constructor(private readonly alEliminar: () => void) {
    // Llena el formulario cuando llega el perfil, sin pisar lo que el ciudadano ya empezó a editar.
    effect(() => {
      const perfil = this.perfil.perfil();
      if (perfil && this.datos.pristine) {
        this.datos.reset({ nombre: perfil.nombre, telefono: perfil.telefono ?? '', avisosCorreo: perfil.avisosCorreo });
      }
    });
  }

  guardar(): void {
    if (this.datos.invalid) {
      this.datos.markAllAsTouched();
      return;
    }
    this.guardado.ejecutar(this.api.actualizarPerfil(this.datos.getRawValue()), this.datos, (perfil) => {
      this.perfil.actualizar(perfil);
      this.datos.markAsPristine();
    });
  }

  cambiarPassword(): void {
    this.password.controls.nuevaPassword.updateValueAndValidity();
    if (this.password.invalid) {
      this.password.markAllAsTouched();
      return;
    }
    // Tokens nuevos de esta sesión: las demás sesiones de la cuenta se cierran en su siguiente refresco.
    this.cambioPassword.ejecutar(this.api.cambiarPasswordCiudadano(this.password.getRawValue()), this.password, (nueva) => {
      this.sesion.iniciar(nueva);
      this.password.reset();
    });
  }

  /** Eliminar la cuenta (RF-012): los reportes se conservan sin datos personales. */
  eliminar(): void {
    if (this.eliminacion.invalid) {
      this.eliminacion.markAllAsTouched();
      return;
    }
    this.baja.ejecutar(this.api.eliminarCuenta({ confirmacion: CONFIRMACION }), this.eliminacion, () => {
      this.sesion.descartar();
      this.alEliminar();
    });
  }
}
