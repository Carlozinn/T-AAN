import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AccesoService, Sesion } from '@taan/comun/api';
import { leerApiError } from '@taan/comun/errores/api-error';
import { marcarErroresDeCampo } from '@taan/comun/errores/errores-formulario';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { AccesoGoogle } from '../../../compartido/acceso-google';
import { Captcha } from '@taan/comun/ui/captcha';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { Logo } from '@taan/comun/ui/logo';
import { VerPassword } from '../../../compartido/ver-password';
import { ReenvioVerificacion } from '@taan/comun/ui/reenvio-verificacion';

/**
 * Registro ciudadano con correo (CU-24): nombre, correo, contraseña, aviso de privacidad y
 * verificación antiabuso (RNF-022). La cuenta podrá reportar después de confirmar el enlace.
 */
@Component({
  selector: 'taan-registro',
  imports: [ReactiveFormsModule, RouterLink, ErrorCampo, Captcha, ReenvioVerificacion, VerPassword, AccesoGoogle, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registro.html',
})
export class Registro {
  private readonly auth = inject(AccesoService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly captcha = viewChild.required(Captcha);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    aceptaAvisoPrivacidad: [false, Validators.requiredTrue],
    campoAuxiliar: [''],
  });
  protected readonly captchaToken = signal<string | null>(null);
  protected readonly faltaCaptcha = signal(false);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Correo al que se envió el enlace; con él se muestra la confirmación. */
  protected readonly enviadoA = signal<string | null>(null);

  /** Con Google la cuenta se crea en un solo paso y ya no hace falta confirmar el correo. */
  protected entrarConGoogle(sesion: Sesion): void {
    this.sesion.iniciar(sesion);
    this.router.navigateByUrl('/reportar');
  }

  protected registrar(): void {
    const captchaToken = this.captchaToken();
    this.faltaCaptcha.set(!captchaToken);
    if (this.formulario.invalid || !captchaToken) {
      this.formulario.markAllAsTouched();
      return;
    }
    const datos = this.formulario.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    this.auth
      .registrarCiudadanoCorreo({ ...datos, captchaToken })
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: () => this.enviadoA.set(datos.correo),
        error: (e) => {
          const error = leerApiError(e);
          marcarErroresDeCampo(this.formulario, error);
          this.error.set(mensajeDeError(error));
          this.captcha().reiniciar();
        },
      });
  }
}
