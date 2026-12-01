import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { PushNotificationSchema, PushNotifications } from '@capacitor/push-notifications';

/** Aviso de seguimiento que envía el backend: el resumen del cambio y el folio del reporte. */
export interface AvisoPush {
  cuerpo: string;
  folio?: string;
}

const aviso = (n: PushNotificationSchema): AvisoPush => ({ cuerpo: n.body ?? '', folio: n.data?.folio });

/** Avisos push con Firebase Cloud Messaging (RF-034). En el navegador no hay push. */
@Injectable({ providedIn: 'root' })
export class NotificacionesPushService {
  readonly disponible = Capacitor.isNativePlatform();

  /** Token del celular en Firebase, o null si el ciudadano no da permiso. */
  async obtenerToken(): Promise<string | null> {
    let permiso = await PushNotifications.checkPermissions();
    if (permiso.receive.startsWith('prompt')) {
      permiso = await PushNotifications.requestPermissions();
    }
    if (permiso.receive !== 'granted') {
      return null;
    }
    return new Promise((resolver, rechazar) => {
      const escuchas = Promise.all([
        PushNotifications.addListener('registration', ({ value }) => terminar(() => resolver(value))),
        PushNotifications.addListener('registrationError', ({ error }) => terminar(() => rechazar(new Error(error)))),
      ]);
      const terminar = (accion: () => void) => {
        accion();
        escuchas.then((lista) => lista.forEach((e) => e.remove()));
      };
      escuchas.then(() => PushNotifications.register());
    });
  }

  /**
   * alRecibir: llega con la app abierta (Android entonces no la muestra). alTocar: el ciudadano tocó
   * la notificación; si la app estaba cerrada, el plugin la entrega en cuanto hay quien escuche.
   */
  escuchar(alRecibir: (aviso: AvisoPush) => void, alTocar: (aviso: AvisoPush) => void): void {
    PushNotifications.addListener('pushNotificationReceived', (n) => alRecibir(aviso(n)));
    PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => alTocar(aviso(notification)));
  }
}
