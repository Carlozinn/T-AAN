import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { CuentaCiudadanaService } from '@taan/comun/api';
import { environment } from '../../environments/environment';
import { AvisoPush, NotificacionesPushService } from './nativo/notificaciones-push.service';

/**
 * Avisos push del seguimiento de reportes (RF-034, CU-02): registra el celular en la cuenta al
 * entrar, lleva al detalle del reporte al tocar un aviso y, con la app abierta, lo muestra en pantalla.
 * Sin permiso o sin Firebase la app sigue igual; los avisos también llegan por correo.
 */
@Injectable({ providedIn: 'root' })
export class AvisosPush {
  private readonly push = inject(NotificacionesPushService);
  private readonly cuenta = inject(CuentaCiudadanaService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastController);
  private escuchando = false;

  /** Token registrado con la sesión actual; al cerrar sesión se envía para darlo de baja. */
  readonly token = signal<string | null>(null);

  async activar(): Promise<void> {
    if (!this.push.disponible) {
      return;
    }
    if (!this.escuchando) {
      this.escuchando = true;
      this.push.escuchar(
        (aviso) => this.mostrar(aviso),
        (aviso) => this.abrir(aviso),
      );
    }
    try {
      const token = await this.push.obtenerToken();
      if (token) {
        await firstValueFrom(this.cuenta.registrarDispositivo({ tokenDispositivo: token }));
        this.token.set(token);
      }
    } catch (e) {
      // Solo en desarrollo: p. ej. falta google-services.json o el backend no respondió.
      if (!environment.production) {
        console.error('Avisos push:', (e as Error)?.message ?? e);
      }
    }
  }

  private abrir({ folio }: AvisoPush): void {
    this.router.navigateByUrl(folio ? `/mis-reportes/${encodeURIComponent(folio)}` : '/mis-reportes');
  }

  private async mostrar(aviso: AvisoPush): Promise<void> {
    const toast = await this.toasts.create({
      message: aviso.folio ? `Folio ${aviso.folio}: ${aviso.cuerpo}` : aviso.cuerpo,
      duration: 6000,
      position: 'top',
      buttons: [{ text: 'Ver', handler: () => this.abrir(aviso) }],
    });
    await toast.present();
  }
}
