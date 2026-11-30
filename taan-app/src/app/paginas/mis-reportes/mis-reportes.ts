import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
  RefresherCustomEvent,
} from '@ionic/angular';

import { ListaMisReportes } from '@taan/comun/reportes/lista-mis-reportes';

/** «Mis reportes» (CU-02), con la lógica de la web. Se actualiza al volver a la pestaña o al deslizar hacia abajo. */
@Component({
  selector: 'taan-mis-reportes',
  imports: [RouterLink, DatePipe, IonHeader, IonToolbar, IonTitle, IonContent, IonRefresher, IonRefresherContent, IonList, IonItem, IonLabel, IonButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header><ion-toolbar><ion-title>Mis reportes</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" (ionRefresh)="actualizar($event)"><ion-refresher-content /></ion-refresher>
      @if (lista.error(); as mensaje) {
        <div class="aviso-error" role="alert">
          <p>{{ mensaje }}</p>
          <ion-button fill="outline" (click)="lista.cargarMas()">Intentar de nuevo</ion-button>
        </div>
      }
      @if (lista.cargado() && lista.reportes().length === 0) {
        <p>Aún no tienes reportes. Cuando envíes uno, aquí podrás seguir su avance.</p>
        <ion-button expand="block" routerLink="/reportar">Reportar un problema</ion-button>
      } @else {
        <ion-list>
          @for (reporte of lista.reportes(); track reporte.folio) {
            <ion-item [routerLink]="['/mis-reportes', reporte.folio]" [detail]="true">
              <ion-label>
                <h2>Folio {{ reporte.folio }}</h2>
                <p class="estado">{{ reporte.estadoTexto }}</p>
                <p>{{ reporte.categoria ?? 'Sin categoría todavía' }}</p>
                <p>Actualizado el {{ reporte.actualizadoEn | date: 'medium' }}</p>
              </ion-label>
            </ion-item>
          }
        </ion-list>
      }
      @if (lista.cargando()) {
        <p role="status">Cargando tus reportes…</p>
      } @else if (lista.hayMas()) {
        <ion-button expand="block" fill="outline" (click)="lista.cargarMas()">Ver más reportes</ion-button>
      }
    </ion-content>
  `,
  styles: `.estado { font-weight: 600; color: var(--ion-text-color); }`,
})
export class MisReportes {
  protected readonly lista = new ListaMisReportes();

  /** Ionic conserva la página entre pestañas: al volver se consulta de nuevo (p. ej. tras enviar un reporte). */
  ionViewWillEnter(): void {
    if (this.lista.cargado()) {
      this.lista.recargar();
    }
  }

  protected actualizar(evento: RefresherCustomEvent): void {
    this.lista.recargar(() => evento.target.complete());
  }
}
