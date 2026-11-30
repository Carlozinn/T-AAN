import { Injectable } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

/**
 * Fotografía opcional del reporte (RF-006), lista para el formulario multipart de
 * POST /ciudadano/reportes. Los metadatos GPS los elimina el backend (RNF-017).
 */
@Injectable({ providedIn: 'root' })
export class CamaraService {
  /** La foto tomada o elegida, o null si la persona cancela. */
  async tomarOElegir(): Promise<Blob | null> {
    try {
      const foto = await Camera.getPhoto({
        quality: 80,
        width: 1920, // así queda muy por debajo del límite de 5 MB
        resultType: CameraResultType.Uri,
        source: CameraSource.Prompt, // el ciudadano elige cámara o galería
      });
      if (!foto.webPath) {
        return null;
      }
      const contenido = await (await fetch(foto.webPath)).blob();
      return contenido.type ? contenido : new Blob([contenido], { type: `image/${foto.format}` });
    } catch (e) {
      if (/cancel/i.test((e as Error)?.message ?? '')) {
        return null;
      }
      throw e;
    }
  }
}
