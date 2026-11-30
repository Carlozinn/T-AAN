import { signal } from '@angular/core';
import { finalize } from 'rxjs';

import { AccesoService, LoginGoogle, Sesion } from '../api';
import { leerApiError } from '../errores/api-error';
import { mensajeDeError } from '../errores/mensajes-error';

/**
 * Flujo de «Continuar con Google» (CU-24, CU-04, RNF-001), igual en la web (botón de Google) y en
 * la app (selector nativo de cuentas): se entra con el idToken; si el correo aún no tiene cuenta, el
 * backend pide el aviso de privacidad y la verificación, que se completan con el mismo idToken.
 */
export class FlujoGoogle {
  /** idToken de una cuenta nueva que espera aviso y verificación. */
  readonly idTokenNuevo = signal<string | null>(null);
  readonly acepta = signal(false);
  readonly captcha = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);

  constructor(
    private readonly auth: AccesoService,
    private readonly alEntrar: (sesion: Sesion) => void,
    private readonly alFallar: () => void = () => undefined,
  ) {}

  entrar(datos: LoginGoogle): void {
    this.enviando.set(true);
    this.error.set(null);
    this.auth
      .accederConGoogle(datos)
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: (sesion) => this.alEntrar(sesion),
        error: (e) => {
          const error = leerApiError(e);
          // Cuenta nueva: se pide el aviso y la verificación sin volver a pasar por Google.
          if (error.codigo === 'AVISO_PRIVACIDAD_REQUERIDO' && !datos.aceptaAvisoPrivacidad) {
            this.idTokenNuevo.set(datos.idToken);
            return;
          }
          this.error.set(mensajeDeError(error));
          this.alFallar();
        },
      });
  }

  crearCuenta(): void {
    const idToken = this.idTokenNuevo();
    if (idToken) {
      this.entrar({ idToken, aceptaAvisoPrivacidad: true, captchaToken: this.captcha() ?? undefined });
    }
  }

  cancelar(): void {
    this.idTokenNuevo.set(null);
    this.acepta.set(false);
    this.captcha.set(null);
    this.error.set(null);
  }
}
