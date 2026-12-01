import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';

import { BASE, backend, proveedoresDePrueba } from '../../testing/utilidades';
import { AvisosPush } from './avisos-push';
import { AvisoPush, NotificacionesPushService } from './nativo/notificaciones-push.service';

describe('AvisosPush', () => {
  let obtenerToken: ReturnType<typeof vi.fn>;
  let alRecibir: (aviso: AvisoPush) => void;
  let alTocar: (aviso: AvisoPush) => void;
  let escuchar: ReturnType<typeof vi.fn>;
  let crearToast: ReturnType<typeof vi.fn>;
  let navegar: ReturnType<typeof vi.spyOn>;

  function configurar(disponible = true) {
    obtenerToken = vi.fn().mockResolvedValue('token-fcm');
    escuchar = vi.fn((recibir, tocar) => {
      alRecibir = recibir;
      alTocar = tocar;
    });
    crearToast = vi.fn().mockResolvedValue({ present: vi.fn().mockResolvedValue(undefined) });
    TestBed.configureTestingModule({
      providers: [
        ...proveedoresDePrueba,
        { provide: NotificacionesPushService, useValue: { disponible, obtenerToken, escuchar } },
        { provide: ToastController, useValue: { create: crearToast } },
      ],
    });
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    return TestBed.inject(AvisosPush);
  }

  /** Activa los avisos respondiendo el registro del dispositivo. */
  async function activar(avisos: AvisosPush) {
    const activacion = avisos.activar();
    const registro = await vi.waitFor(() => backend().expectOne(`${BASE}/ciudadano/dispositivos`));
    expect(registro.request.body).toEqual({ tokenDispositivo: 'token-fcm' });
    registro.flush(null, { status: 204, statusText: 'No Content' });
    await activacion;
  }

  it('registra el token del celular en la cuenta y lo guarda para la baja al salir', async () => {
    const avisos = configurar();
    await activar(avisos);
    expect(avisos.token()).toBe('token-fcm');
  });

  it('sin permiso no registra nada', async () => {
    const avisos = configurar();
    obtenerToken.mockResolvedValue(null);
    await avisos.activar();
    backend().expectNone(`${BASE}/ciudadano/dispositivos`);
    expect(avisos.token()).toBeNull();
  });

  it('en el navegador no hace nada', async () => {
    const avisos = configurar(false);
    await avisos.activar();
    expect(obtenerToken).not.toHaveBeenCalled();
    expect(escuchar).not.toHaveBeenCalled();
  });

  it('si Firebase falla la app sigue sin avisos y el error solo va a la consola', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const avisos = configurar();
    obtenerToken.mockRejectedValue(new Error('Default FirebaseApp is not initialized'));
    await avisos.activar();
    expect(avisos.token()).toBeNull();
    expect(consola).toHaveBeenCalledWith('Avisos push:', 'Default FirebaseApp is not initialized');
    consola.mockRestore();
  });

  it('al tocar un aviso abre el detalle del reporte', async () => {
    const avisos = configurar();
    await activar(avisos);
    alTocar({ cuerpo: 'Tu reporte está en atención.', folio: 'F-2026-000045' });
    expect(navegar).toHaveBeenCalledWith('/mis-reportes/F-2026-000045');
  });

  it('con la app abierta lo muestra en pantalla con la opción de verlo', async () => {
    const avisos = configurar();
    await activar(avisos);
    await alRecibir({ cuerpo: 'Tu reporte está en atención.', folio: 'F-2026-000045' });
    const opciones = crearToast.mock.calls[0][0];
    expect(opciones.message).toBe('Folio F-2026-000045: Tu reporte está en atención.');
    opciones.buttons[0].handler();
    expect(navegar).toHaveBeenCalledWith('/mis-reportes/F-2026-000045');
  });

  it('escucha una sola vez aunque se active en cada inicio de sesión', async () => {
    const avisos = configurar();
    await activar(avisos);
    await activar(avisos);
    expect(escuchar).toHaveBeenCalledTimes(1);
  });
});
