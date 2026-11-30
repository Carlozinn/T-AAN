import { Injectable } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';

import { Posicion } from '@taan/comun/reportes/flujo-reporte';

/** Ubicación del problema (RF-005): punto de partida del mapa, que el ciudadano puede ajustar. */
@Injectable({ providedIn: 'root' })
export class UbicacionService {
  async actual(): Promise<Posicion> {
    const { coords } = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
    return { latitud: coords.latitude, longitud: coords.longitude, precision: coords.accuracy };
  }
}
