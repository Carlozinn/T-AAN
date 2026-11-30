import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { MapaUbicacion } from '@taan/comun/mapa/mapa-ubicacion';
import { FlujoReporte, Posicion } from '@taan/comun/reportes/flujo-reporte';
import { Captcha } from '@taan/comun/ui/captcha';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { ReenvioVerificacion } from '@taan/comun/ui/reenvio-verificacion';

/**
 * Registrar un reporte en una sola pantalla (CU-01, RNF-001). La lógica es la de la app
 * (FlujoReporte); aquí la posición viene del navegador y las fotos de un campo de archivos.
 */
@Component({
  selector: 'taan-nuevo-reporte',
  imports: [ReactiveFormsModule, RouterLink, MapaUbicacion, ErrorCampo, ReenvioVerificacion, Captcha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nuevo-reporte.html',
  styleUrl: './nuevo-reporte.scss',
})
export class NuevoReporte {
  private readonly captcha = viewChild(Captcha);
  protected readonly flujo = new FlujoReporte('web', () => this.captcha()?.reiniciar());

  constructor() {
    this.usarMiUbicacion();
  }

  protected usarMiUbicacion(): void {
    this.flujo.ubicar(
      () =>
        new Promise<Posicion>((resolver, rechazar) => {
          if (!navigator.geolocation) {
            rechazar(new Error('Sin geolocalización'));
            return;
          }
          navigator.geolocation.getCurrentPosition(
            ({ coords }) => resolver({ latitud: coords.latitude, longitud: coords.longitude, precision: coords.accuracy }),
            rechazar,
            { enableHighAccuracy: true, timeout: 10000 },
          );
        }),
    );
  }

  protected agregarFotos(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    this.flujo.agregarFotos(Array.from(entrada.files ?? []));
    entrada.value = '';
  }
}
