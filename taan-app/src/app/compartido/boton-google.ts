import { ChangeDetectionStrategy, Component, inject, output, signal, viewChild } from '@angular/core';
import { IonButton, IonCheckbox } from '@ionic/angular';

import { AccesoService, Sesion } from '@taan/comun/api';
import { FlujoGoogle } from '@taan/comun/cuenta/flujo-google';
import { Captcha } from '@taan/comun/ui/captcha';
import { environment } from '../../environments/environment';
import { GoogleNativo } from '../core/nativo/google-nativo.service';

/** «Continuar con Google» en la app (RNF-001): mismo flujo que la web, con el selector nativo de cuentas. */
@Component({
  selector: 'taan-boton-google',
  imports: [IonButton, IonCheckbox, Captcha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (google.disponible) {
      @if (!flujo.idTokenNuevo()) {
        <ion-button expand="block" fill="outline" [disabled]="flujo.enviando()" (click)="continuar()">
          Continuar con Google
        </ion-button>
      } @else {
        <div class="aviso" role="status">
          <p>Es tu primera vez con Google en T’AAN. Para crear tu cuenta, acepta el aviso de privacidad y completa la verificación.</p>
          <ion-checkbox labelPlacement="end" [checked]="flujo.acepta()" (ionChange)="flujo.acepta.set($event.detail.checked)">
            Acepto el aviso de privacidad de T’AAN.
          </ion-checkbox>
          <taan-captcha (token)="flujo.captcha.set($event)" />
          <ion-button expand="block" [disabled]="flujo.enviando() || !flujo.acepta() || !flujo.captcha()" (click)="flujo.crearCuenta()">
            {{ flujo.enviando() ? 'Creando cuenta…' : 'Crear mi cuenta' }}
          </ion-button>
          <ion-button expand="block" fill="clear" (click)="flujo.cancelar()">Cancelar</ion-button>
        </div>
      }
      @if (flujo.error() ?? errorGoogle(); as mensaje) {
        <p class="aviso-error" role="alert">{{ mensaje }}</p>
      }
      <p class="separador">o con tu correo</p>
    }
  `,
  styles: `.separador { text-align: center; color: var(--ion-color-medium); margin: 1rem 0; }`,
})
export class BotonGoogle {
  readonly sesion = output<Sesion>();

  protected readonly google = inject(GoogleNativo);
  protected readonly errorGoogle = signal<string | null>(null);
  private readonly verificacion = viewChild(Captcha);
  protected readonly flujo = new FlujoGoogle(
    inject(AccesoService),
    (sesion) => this.sesion.emit(sesion),
    () => this.verificacion()?.reiniciar(),
  );

  protected async continuar(): Promise<void> {
    this.errorGoogle.set(null);
    try {
      const idToken = await this.google.obtenerIdToken();
      if (idToken) {
        this.flujo.entrar({ idToken });
      }
    } catch (e) {
      // Solo en desarrollo: el mensaje real del plugin (p. ej. «[28444] …») ayuda a diagnosticar; al usuario no se le muestra.
      if (!environment.production) {
        console.error('Acceso nativo con Google:', (e as Error)?.message ?? e);
      }
      this.errorGoogle.set('No pudimos abrir el acceso con Google. Inténtalo de nuevo o usa tu correo.');
    }
  }
}
