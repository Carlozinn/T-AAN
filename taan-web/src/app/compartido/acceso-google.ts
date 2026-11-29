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
import { finalize } from 'rxjs';

import { AccesoService, LoginGoogle, Sesion } from '@taan/comun/api';
import { leerApiError } from '@taan/comun/errores/api-error';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';
import { environment } from '../../environments/environment';
import { Captcha } from './captcha';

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
      @if (!idTokenNuevo()) {
        <div #boton class="boton-google" aria-label="Continuar con Google"></div>
        @if (sinCarga()) {
          <p class="error-campo">No pudimos cargar el acceso con Google. Revisa tu conexión o usa tu correo.</p>
        }
      } @else {
        <div class="aviso" role="status">
          <p>Es tu primera vez con Google en T’AAN. Para crear tu cuenta, acepta el aviso de privacidad y completa la verificación.</p>
          <div class="campo-casilla">
            <input id="aviso-google" type="checkbox" [checked]="acepta()" (change)="acepta.set($any($event.target).checked)" />
            <label for="aviso-google">Acepto el aviso de privacidad de T’AAN.</label>
          </div>
          <taan-captcha (token)="captcha.set($event)" />
          <div class="acciones">
            <button class="boton" type="button" [disabled]="enviando() || !acepta() || !captcha()" (click)="crearCuenta()">
              {{ enviando() ? 'Creando cuenta…' : 'Crear mi cuenta' }}
            </button>
            <button class="boton-secundario" type="button" (click)="cancelar()">Cancelar</button>
          </div>
        </div>
      }
      @if (error(); as mensaje) {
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
  protected readonly idTokenNuevo = signal<string | null>(null);
  protected readonly acepta = signal(false);
  protected readonly captcha = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sinCarga = signal(false);

  private readonly auth = inject(AccesoService);
  private readonly boton = viewChild<ElementRef<HTMLDivElement>>('boton');
  private readonly verificacion = viewChild(Captcha);

  constructor() {
    // El botón se dibuja cada vez que su contenedor aparece (también al cancelar la creación).
    effect(() => {
      const contenedor = this.boton()?.nativeElement;
      if (contenedor) {
        this.dibujar(contenedor);
      }
    });
  }

  protected crearCuenta(): void {
    const idToken = this.idTokenNuevo();
    if (idToken) {
      this.entrar({ idToken, aceptaAvisoPrivacidad: true, captchaToken: this.captcha() ?? undefined });
    }
  }

  protected cancelar(): void {
    this.idTokenNuevo.set(null);
    this.acepta.set(false);
    this.captcha.set(null);
    this.error.set(null);
  }

  private dibujar(contenedor: HTMLElement): void {
    cargarGoogle()
      .then((google) => {
        google.initialize({ client_id: this.clientId, callback: ({ credential }) => this.entrar({ idToken: credential }) });
        google.renderButton(contenedor, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'es', width: 300 });
      })
      .catch(() => this.sinCarga.set(true));
  }

  private entrar(datos: LoginGoogle): void {
    this.enviando.set(true);
    this.error.set(null);
    this.auth
      .accederConGoogle(datos)
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: (sesion) => this.sesion.emit(sesion),
        error: (e) => {
          const error = leerApiError(e);
          // Cuenta nueva: se pide el aviso y la verificación sin volver a pasar por Google.
          if (error.codigo === 'AVISO_PRIVACIDAD_REQUERIDO' && !datos.aceptaAvisoPrivacidad) {
            this.idTokenNuevo.set(datos.idToken);
            return;
          }
          this.error.set(mensajeDeError(error));
          this.verificacion()?.reiniciar();
        },
      });
  }
}
