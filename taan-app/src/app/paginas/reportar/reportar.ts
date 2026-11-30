import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonTextarea, IonTitle, IonToolbar } from '@ionic/angular';

import { MapaUbicacion } from '@taan/comun/mapa/mapa-ubicacion';
import { FlujoReporte, MAX_FOTOS } from '@taan/comun/reportes/flujo-reporte';
import { Captcha } from '@taan/comun/ui/captcha';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { ReenvioVerificacion } from '@taan/comun/ui/reenvio-verificacion';
import { CamaraService } from '../../core/nativo/camara.service';
import { UbicacionService } from '../../core/nativo/ubicacion.service';

/**
 * Reportar en una sola pantalla (CU-01, RNF-001): qué pasa, dónde (GPS y mapa) y foto opcional.
 * La lógica es la misma de la web (FlujoReporte); aquí la posición y las fotos vienen del celular.
 */
@Component({
  selector: 'taan-reportar',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonTextarea,
    IonInput,
    IonButton,
    MapaUbicacion,
    ErrorCampo,
    Captcha,
    ReenvioVerificacion,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header><ion-toolbar><ion-title>Reportar un problema</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      @let f = flujo;
      @if (f.creado(); as reporte) {
        <h1>Recibimos tu reporte</h1>
        <p role="status">
          Tu folio es <strong class="folio">{{ reporte.folio }}</strong>. Puedes seguir su avance en «Mis reportes».
        </p>
        <ion-button expand="block" [routerLink]="['/mis-reportes', reporte.folio]">Ver mi reporte</ion-button>
        <ion-button expand="block" fill="outline" (click)="f.otroReporte()">Enviar otro reporte</ion-button>
      } @else if (f.perfil.suspendida()) {
        <p class="aviso">Mientras tu cuenta esté suspendida no puedes enviar reportes. Puedes seguir consultando los que ya enviaste.</p>
      } @else {
        @if (f.error(); as mensaje) {
          <div class="aviso-error" role="alert">
            <p>{{ mensaje }}</p>
            @if (f.correoSinVerificar() && f.perfil.perfil(); as p) {
              <taan-reenvio-verificacion [correo]="p.correo" />
            }
          </div>
        }

        <form [formGroup]="f.formulario" (ngSubmit)="f.enviar()" novalidate>
          <ion-textarea
            label="¿Qué está pasando?"
            labelPlacement="stacked"
            fill="outline"
            [rows]="4"
            [autoGrow]="true"
            helperText="Descríbelo con tus palabras; no necesitas saber a quién le corresponde."
            formControlName="descripcion"
          />
          <taan-error-campo [control]="f.formulario.controls.descripcion" />

          <fieldset>
            <legend>¿Dónde está?</legend>
            <p class="ayuda">Toca el mapa o arrastra el marcador hasta el lugar del problema.</p>
            <taan-mapa-ubicacion #mapa [(ubicacion)]="flujo.ubicacion" />
            <ion-button expand="block" fill="outline" [disabled]="f.buscandoUbicacion()" (click)="usarMiUbicacion()">
              {{ f.buscandoUbicacion() ? 'Buscando tu ubicación…' : 'Usar mi ubicación' }}
            </ion-button>
            <ion-button expand="block" fill="clear" (click)="mapa.marcarCentro()">Marcar el centro del mapa</ion-button>
            <div aria-live="polite">
              @if (f.avisoUbicacion(); as aviso) {
                <p class="ayuda">{{ aviso }}</p>
              }
              @if (!f.ubicacion()) {
                @if (f.intentoEnvio()) {
                  <span class="error-campo">Marca en el mapa dónde está el problema.</span>
                }
              } @else if (f.cobertura.isLoading()) {
                <p class="ayuda">Revisando la ubicación…</p>
              } @else if (f.fueraDeCobertura()) {
                <p class="aviso-error">T’AAN todavía no opera en esta ubicación. Si es una emergencia, llama al 911.</p>
              } @else if (f.cobertura.hasValue()) {
                <p class="aviso-exito">Ubicación dentro de la zona de atención{{ f.cobertura.value().zona ? ': ' + f.cobertura.value().zona : '' }}.</p>
              }
            </div>
          </fieldset>

          <fieldset>
            <legend>Fotos (opcional, hasta {{ maxFotos }})</legend>
            @if (f.fotos().length) {
              <ul class="fotos">
                @for (foto of f.fotos(); track foto.vistaPrevia; let i = $index) {
                  <li>
                    <img [src]="foto.vistaPrevia" [alt]="'Vista previa de la foto ' + (i + 1)" />
                    <ion-button size="small" fill="outline" (click)="f.quitarFoto(i)">Quitar foto {{ i + 1 }}</ion-button>
                  </li>
                }
              </ul>
            }
            <ion-button expand="block" fill="outline" [disabled]="f.fotos().length >= maxFotos" (click)="agregarFoto()">
              Tomar o elegir una foto
            </ion-button>
            @if (f.avisoFotos(); as aviso) {
              <span class="error-campo" role="status">{{ aviso }}</span>
            }
          </fieldset>

          @if (f.requiereTelefono()) {
            <ion-input
              label="Tu teléfono"
              labelPlacement="stacked"
              fill="outline"
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              helperText="10 dígitos, sin espacios. Solo se usa si el área necesita más datos; se guarda en tu perfil."
              formControlName="telefono"
            />
            <taan-error-campo [control]="f.formulario.controls.telefono" />
          }

          <div class="trampa" aria-hidden="true">
            <label for="campo-auxiliar">No llenes este campo</label>
            <input id="campo-auxiliar" formControlName="campoAuxiliar" tabindex="-1" autocomplete="off" />
          </div>

          @if (f.verificacionRequerida()) {
            <p class="ayuda">Por seguridad, completa esta verificación para enviar el reporte.</p>
            <taan-captcha (token)="f.captchaToken.set($event)" />
            @if (f.intentoEnvio() && !f.captchaToken()) {
              <span class="error-campo">Completa la verificación para continuar.</span>
            }
          }

          <ion-button expand="block" type="submit" [disabled]="f.enviando() || f.fueraDeCobertura()">
            {{ f.enviando() ? 'Enviando…' : 'Enviar reporte' }}
          </ion-button>
        </form>
      }
    </ion-content>
  `,
  styles: `
    fieldset { border: 0; padding: 0; margin: 1rem 0 0; }
    legend { font-weight: 600; margin-bottom: 0.25rem; }
    .fotos { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
    .fotos img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 0.5rem; }
    .folio { font-size: 1.25rem; }
    ion-input, taan-captcha { display: block; margin-top: 0.75rem; }
    ion-button[type='submit'] { margin-top: 1rem; }
  `,
})
export class Reportar {
  private readonly ubicacion = inject(UbicacionService);
  private readonly camara = inject(CamaraService);
  private readonly captcha = viewChild(Captcha);
  protected readonly flujo = new FlujoReporte('app', () => this.captcha()?.reiniciar());
  protected readonly maxFotos = MAX_FOTOS;

  constructor() {
    this.usarMiUbicacion();
  }

  protected usarMiUbicacion(): void {
    this.flujo.ubicar(() => this.ubicacion.actual());
  }

  protected async agregarFoto(): Promise<void> {
    try {
      const foto = await this.camara.tomarOElegir();
      if (foto) {
        this.flujo.agregarFotos([foto]);
      }
    } catch {
      this.flujo.avisoFotos.set('No pudimos abrir la cámara. Revisa que T’AAN tenga permiso de usarla e inténtalo de nuevo.');
    }
  }
}
