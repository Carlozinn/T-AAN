import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  inject,
  input,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AccesoService, Sesion } from '@taan/comun/api';
import { leerApiError } from '@taan/comun/errores/api-error';
import { marcarErroresDeCampo } from '@taan/comun/errores/errores-formulario';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { AccesoGoogle } from '../../../compartido/acceso-google';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { Logo } from '@taan/comun/ui/logo';
import { VerPassword } from '../../../compartido/ver-password';
import { destinoSeguro } from '../../../core/auth/rutas-acceso';

/**
 * Inicio de sesión con correo (CU-04): ciudadano o, con el dato de ruta «institucional», personal,
 * coordinación y administrador. Al entrar vuelve a la página que se pidió (p. ej. un enlace del correo).
 */
@Component({
  selector: 'taan-acceso',
  imports: [ReactiveFormsModule, RouterLink, ErrorCampo, VerPassword, AccesoGoogle, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acceso.html',
})
export class Acceso {
  /** Query param «volver». */
  readonly volver = input<string>();
  /** Query param que llega después de eliminar la cuenta. */
  readonly cuentaEliminada = input<string>();
  /** Dato de ruta: acceso del personal institucional y del administrador. */
  readonly institucional = input(false, { transform: booleanAttribute });

  private readonly auth = inject(AccesoService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    correo: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected entrar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    const credenciales = this.formulario.getRawValue();
    const acceso = this.institucional()
      ? this.auth.iniciarSesionInstitucional(credenciales)
      : this.auth.iniciarSesionCiudadano(credenciales);
    acceso.pipe(finalize(() => this.enviando.set(false))).subscribe({
      next: (sesion) => this.entrarCon(sesion),
      error: (e) => {
        const error = leerApiError(e);
        marcarErroresDeCampo(this.formulario, error);
        this.error.set(mensajeDeError(error));
      },
    });
  }

  protected entrarCon(sesion: Sesion): void {
    this.sesion.iniciar(sesion);
    this.router.navigateByUrl(this.destino(sesion));
  }

  /** Cada rol vuelve solo a su sección; la credencial temporal la exige el guard de esa sección. */
  private destino(sesion: Sesion): string {
    const seccion = {
      ciudadano: '/reportar',
      administrador: '/admin',
      personal_area: '/institucional',
      coordinacion: '/institucional',
    }[sesion.rol];
    const volver = destinoSeguro(this.volver(), seccion);
    const raiz = seccion === '/reportar' ? '/' : seccion;
    return volver.startsWith(raiz) && !volver.startsWith('/institucional/acceso')
      ? volver
      : seccion;
  }
}
