import { Injectable } from '@angular/core';
import { SocialLogin } from '@capgo/capacitor-social-login';

import { environment } from '../../../environments/environment';

/**
 * Selector de cuentas de Google nativo (Credential Manager en Android): Google no permite su botón
 * web dentro de un WebView. Con el client ID WEB, el idToken sale con el mismo «aud» que en la web,
 * así que el backend lo verifica igual (GOOGLE_CLIENT_ID).
 */
@Injectable({ providedIn: 'root' })
export class GoogleNativo {
  readonly disponible = !!environment.googleClientId;
  private inicializacion: Promise<void> | undefined;

  /** idToken de la cuenta elegida, o null si la persona cancela. */
  async obtenerIdToken(): Promise<string | null> {
    this.inicializacion ??= SocialLogin.initialize({ google: { webClientId: environment.googleClientId } });
    await this.inicializacion;
    try {
      // Sin «scopes»: con la MainActivity estándar el plugin los rechaza (email y perfil ya vienen).
      const { result } = await SocialLogin.login({ provider: 'google', options: {} });
      const idToken = 'idToken' in result ? result.idToken : null;
      if (!idToken) {
        throw new Error('Google no devolvió un idToken.');
      }
      return idToken;
    } catch (e) {
      if ((e as { code?: string }).code === 'USER_CANCELLED') {
        return null;
      }
      throw e;
    }
  }
}
