import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonTextarea,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { ImgProtegida } from '@taan/comun/archivos/img-protegida';
import { DetalleMiReporte } from '@taan/comun/reportes/detalle-mi-reporte';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { Historial } from '@taan/comun/ui/historial';

/**
 * Detalle de un reporte propio (CU-02, CU-03, CU-23) en /mis-reportes/:folio, con la lógica de la web:
 * estado, quién lo atiende, fotos, evidencia de la atención, historial y, si está resuelto, confirmar o reabrir una vez.
 */
@Component({
  selector: 'taan-detalle-reporte',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonButton,
    IonTextarea,
    ImgProtegida,
    Historial,
    ErrorCampo,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/mis-reportes" text="" /></ion-buttons>
        <ion-title>Folio {{ folio() }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @let d = detalle;
      @if (d.errorCarga(); as mensaje) {
        <p class="aviso-error" role="alert">{{ mensaje }}</p>
      } @else if (d.reporte.hasValue()) {
        @let r = d.reporte.value();
        <p class="estado">{{ r.estadoTexto }}</p>
        <ion-list lines="none">
          <ion-item><ion-label><p>Categoría</p><h2>{{ r.categoria ?? 'Sin categoría todavía' }}</h2></ion-label></ion-item>
          <ion-item><ion-label><p>Enviado el</p><h2>{{ r.creadoEn | date: 'medium' }}</h2></ion-label></ion-item>
          @if (r.organizacion) {
            <ion-item>
              <ion-label><p>Lo atiende</p><h2>{{ r.organizacion }}@if (r.area) { · {{ r.area }} }</h2></ion-label>
            </ion-item>
          }
        </ion-list>

        @if (d.confirmado()) {
          <p class="aviso-exito" role="status">Gracias por confirmar que el problema se resolvió.</p>
        }
        @if (d.errorAccion(); as mensaje) {
          <p class="aviso-error" role="alert">{{ mensaje }}</p>
        }

        @if (r.evidenciasAtencion?.length) {
          <section aria-labelledby="titulo-evidencia">
            <h2 id="titulo-evidencia">Evidencia de la atención</h2>
            <p class="ayuda">Fotografías que subió el área que atiende tu reporte.</p>
            <div class="fotos">
              @for (evidencia of r.evidenciasAtencion; track evidencia.id; let i = $index) {
                <taan-img-protegida [archivoId]="evidencia.id" [alt]="'Evidencia ' + (i + 1) + ' de la atención'" />
              }
            </div>
          </section>
        }

        @if (d.puedeResponder()) {
          <section aria-labelledby="titulo-respuesta">
            <h2 id="titulo-respuesta">¿Se resolvió el problema?</h2>
            @if (r.reapertura?.venceEn; as vence) {
              <p class="ayuda">Si sigue igual, puedes reabrir el reporte una sola vez, hasta el {{ vence | date: 'longDate' }}.</p>
            }
            @if (d.reabriendo()) {
              <form [formGroup]="d.reapertura" (ngSubmit)="d.reabrir(r.folio)" novalidate>
                <ion-textarea label="¿Qué sigue sin resolverse?" labelPlacement="stacked" fill="outline" [rows]="4" formControlName="motivo" />
                <taan-error-campo [control]="d.reapertura.controls.motivo" />
                <ion-button expand="block" type="submit" [disabled]="d.enviando()">Reabrir reporte</ion-button>
                <ion-button expand="block" fill="clear" (click)="d.reabriendo.set(false)">Cancelar</ion-button>
              </form>
            } @else {
              <ion-button expand="block" [disabled]="d.enviando()" (click)="d.confirmar(r.folio)">Sí, se resolvió</ion-button>
              <ion-button expand="block" fill="outline" (click)="d.reabriendo.set(true)">No, sigue igual</ion-button>
            }
          </section>
        }

        @if (r.rechazo; as rechazo) {
          <section class="aviso" aria-labelledby="titulo-rechazo">
            <h2 id="titulo-rechazo">Por qué no se atenderá</h2>
            <p>{{ d.motivoRechazo(rechazo.motivo) }}</p>
            @if (rechazo.texto) {
              <p>{{ rechazo.texto }}</p>
            }
            @if (rechazo.contactoArea?.telefono || rechazo.contactoArea?.correo) {
              <p>Si tienes dudas, comunícate con el área:</p>
              <ul>
                @if (rechazo.contactoArea?.telefono; as telefono) {
                  <li>Teléfono: <a [href]="'tel:' + telefono">{{ telefono }}</a></li>
                }
                @if (rechazo.contactoArea?.correo; as correo) {
                  <li>Correo: <a [href]="'mailto:' + correo">{{ correo }}</a></li>
                }
              </ul>
            }
          </section>
        }

        @if (r.reportePrincipal; as principal) {
          <section aria-labelledby="titulo-principal">
            <h2 id="titulo-principal">Seguimiento del reporte principal</h2>
            <p>
              Alguien más ya había reportado este problema, así que se atiende con el folio
              <strong>{{ principal.folio }}</strong>. Su estado actual es: <strong>{{ principal.estadoTexto }}</strong>.
            </p>
            <taan-historial [eventos]="principal.historial ?? []" />
          </section>
        }

        @if (r.canalesExternos?.length) {
          <section aria-labelledby="titulo-canales">
            <h2 id="titulo-canales">Dónde dar seguimiento</h2>
            <p>Este problema lo atiende una institución que todavía no recibe reportes en T’AAN. Comunícate por sus canales oficiales:</p>
            <ul>
              @for (canal of r.canalesExternos; track canal.id) {
                <li>
                  @if (canal.organizacion) {
                    <strong>{{ canal.organizacion }}:</strong>
                  }
                  @if (d.enlaceCanal(canal); as enlace) {
                    <a [href]="enlace" target="_blank" rel="noopener noreferrer">{{ canal.valor }}</a>
                  } @else {
                    {{ canal.valor }}
                  }
                  <span class="ayuda"> Fuente: {{ canal.fuenteVerificacion }}</span>
                </li>
              }
            </ul>
          </section>
        }

        <h2>Descripción</h2>
        <p class="descripcion">{{ r.descripcion }}</p>

        @if (r.fotos?.length) {
          <h2>Fotografías</h2>
          <div class="fotos">
            @for (foto of r.fotos; track foto.id; let i = $index) {
              <taan-img-protegida [archivoId]="foto.id" [alt]="'Fotografía ' + (i + 1) + ' del reporte'" />
            }
          </div>
        }

        @if (r.ubicacion; as u) {
          <h2>Ubicación</h2>
          <p>
            <a [href]="'https://www.google.com/maps?q=' + u.latitud + ',' + u.longitud" target="_blank" rel="noopener noreferrer">
              Ver la ubicación en el mapa
            </a>
          </p>
        }

        <h2>Historial</h2>
        <taan-historial [eventos]="r.historial ?? []" />
      } @else {
        <p role="status">Cargando el reporte…</p>
      }
    </ion-content>
  `,
  styles: `
    .estado { font-size: 1.1rem; font-weight: 600; }
    .descripcion { white-space: pre-line; }
    .fotos { display: grid; gap: 0.5rem; }
    h2 { font-size: 1.1rem; margin-top: 1.25rem; }
  `,
})
export class DetalleReporte {
  /** Parámetro de ruta :folio (también llega desde los enlaces del correo). */
  readonly folio = input.required<string>();
  protected readonly detalle = new DetalleMiReporte(this.folio);
}
