import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  InjectionToken,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { AccesoService, Sesion } from '@taan/comun/api';
import { FlujoGoogle } from '@taan/comun/cuenta/flujo-google';
import { Captcha } from '@taan/comun/ui/captcha';
import { environment } from '../../environments/environment';

interface GoogleIdentity {
  initialize(opciones: { client_id: string; callback: (respuesta: { credential: string }) => void }): void;
  renderButton(elemento: HTMLElement, opciones: object): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

/** Client ID de Google (OAuth, «Aplicación web»); vacío = sin «Continuar con Google». */
export const GOOGLE_CLIENT_ID = new InjectionToken<string>('GOOGLE_CLIENT_ID', {
  providedIn: 'root',
  factory: () => environment.googleClientId,
});

const SCRIPT = 'https://accounts.google.com/gsi/client';
let carga: Promise<GoogleIdentity> | undefined;

function cargarGoogle(): Promise<GoogleIdentity> {
  if (window.google) {
    return Promise.resolve(window.google.accounts.id);
  }
  carga ??= new Promise((resolver, rechazar) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.google ? resolver(window.google.accounts.id) : rechazar(new Error('Google')));
    script.onerror = () => {
      carga = undefined;
      rechazar(new Error('Google'));
    };
    document.head.append(script);
  });
  return carga;
}

/**
 * «Continuar con Google» (CU-24, CU-04, RNF-001): registro e inicio de sesión en un solo paso. Si
 * el correo aún no tiene cuenta, el backend pide aceptar el aviso de privacidad y la verificación
 * antiabuso; se completan aquí mismo con el mismo idToken. Solo aparece si hay client ID configurado.
 */
@Component({
  selector: 'taan-acceso-google',
  imports: [Captcha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (disponible) {
      @if (!flujo.idTokenNuevo()) {
        <div #boton class="boton-google" aria-label="Continuar con Google"></div>
        @if (sinCarga()) {
          <p class="error-campo">No pudimos cargar el acceso con Google. Revisa tu conexión o usa tu correo.</p>
        }
      } @else {
        <div class="aviso" role="status">
          <p>Es tu primera vez con Google en T’AAN. Para crear tu cuenta, acepta el aviso de privacidad y completa la verificación.</p>
          <div class="campo-casilla">
            <input id="aviso-google" type="checkbox" [checked]="flujo.acepta()" (change)="flujo.acepta.set($any($event.target).checked)" />
            <label for="aviso-google">Acepto el aviso de privacidad de T’AAN.</label>
          </div>
          <taan-captcha (token)="flujo.captcha.set($event)" />
          <div class="acciones">
            <button class="boton" type="button" [disabled]="flujo.enviando() || !flujo.acepta() || !flujo.captcha()" (click)="flujo.crearCuenta()">
              {{ flujo.enviando() ? 'Creando cuenta…' : 'Crear mi cuenta' }}
            </button>
            <button class="boton-secundario" type="button" (click)="flujo.cancelar()">Cancelar</button>
          </div>
        </div>
      }
      @if (flujo.error(); as mensaje) {
        <p class="aviso-error" role="alert">{{ mensaje }}</p>
      }
      <p class="separador"><span>{{ separador() }}</span></p>
    }
  `,
  styles: `.boton-google { min-height: 44px; }`,
})
export class AccesoGoogle {
  /** Texto entre este botón y el formulario de correo; solo se ve si Google está disponible. */
  readonly separador = input('o');
  /** Sesión iniciada (cuenta existente o recién creada). */
  readonly sesion = output<Sesion>();

  private readonly clientId = inject(GOOGLE_CLIENT_ID);
  protected readonly disponible = !!this.clientId;
  protected readonly sinCarga = signal(false);
  private readonly boton = viewChild<ElementRef<HTMLDivElement>>('boton');
  private readonly verificacion = viewChild(Captcha);
  protected readonly flujo = new FlujoGoogle(
    inject(AccesoService),
    (sesion) => this.sesion.emit(sesion),
    () => this.verificacion()?.reiniciar(),
  );

  constructor() {
    // El botón se dibuja cada vez que su contenedor aparece (también al cancelar la creación).
    effect(() => {
      const contenedor = this.boton()?.nativeElement;
      if (contenedor) {
        this.dibujar(contenedor);
      }
    });
  }

  private dibujar(contenedor: HTMLElement): void {
    cargarGoogle()
      .then((google) => {
        google.initialize({ client_id: this.clientId, callback: ({ credential }) => this.flujo.entrar({ idToken: credential }) });
        google.renderButton(contenedor, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'es', width: 300 });
      })
      .catch(() => this.sinCarga.set(true));
  }
}
