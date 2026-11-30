import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Sesion } from '@taan/comun/api';
import { GoogleNativo } from '../core/nativo/google-nativo.service';
import { BASE, backend, error, proveedoresDePrueba, texto } from '../../testing/utilidades';
import { BotonGoogle } from './boton-google';

const SESION: Sesion = { accessToken: 'a', refreshToken: 'r', expiraEn: 900, rol: 'ciudadano', requiereTelefono: true };

describe('BotonGoogle (app)', () => {
  let fixture: ComponentFixture<BotonGoogle>;
  let obtenerIdToken: ReturnType<typeof vi.fn>;
  const sesiones: Sesion[] = [];

  beforeEach(async () => {
    sesiones.length = 0;
    obtenerIdToken = vi.fn();
    TestBed.configureTestingModule({
      providers: [...proveedoresDePrueba, { provide: GoogleNativo, useValue: { disponible: true, obtenerIdToken } }],
    });
    fixture = TestBed.createComponent(BotonGoogle);
    fixture.componentInstance.sesion.subscribe((s) => sesiones.push(s));
    await fixture.whenStable();
  });

  const pulsarGoogle = async () => {
    await fixture.componentInstance['continuar']();
    TestBed.tick();
  };

  it('una cuenta existente entra con el idToken del selector nativo', async () => {
    obtenerIdToken.mockResolvedValue('id-token');
    await pulsarGoogle();
    const peticion = backend().expectOne(`${BASE}/auth/ciudadanos/google`);
    expect(peticion.request.body).toEqual({ idToken: 'id-token' });
    peticion.flush(SESION);
    expect(sesiones).toEqual([SESION]);
  });

  it('si la persona cancela no pasa nada', async () => {
    obtenerIdToken.mockResolvedValue(null);
    await pulsarGoogle();
    backend().expectNone(`${BASE}/auth/ciudadanos/google`);
    expect(texto(fixture)).not.toContain('No pudimos');
  });

  it('si el selector falla (p. ej. SHA-1 sin registrar) lo explica sin bloquear el acceso con correo', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    obtenerIdToken.mockRejectedValue(new Error('[28444] Developer console is not set up correctly.'));
    await pulsarGoogle();
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No pudimos abrir el acceso con Google');
    expect(texto(fixture)).toContain('o con tu correo');
    // En desarrollo el mensaje del plugin va a la consola, nunca a la pantalla.
    expect(consola).toHaveBeenCalledWith('Acceso nativo con Google:', '[28444] Developer console is not set up correctly.');
    expect(texto(fixture)).not.toContain('28444');
    consola.mockRestore();
  });

  it('una cuenta nueva pide aviso y verificación', async () => {
    obtenerIdToken.mockResolvedValue('id-token');
    await pulsarGoogle();
    const { cuerpo, opciones } = error(400, 'AVISO_PRIVACIDAD_REQUERIDO');
    backend().expectOne(`${BASE}/auth/ciudadanos/google`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Es tu primera vez con Google');

    const flujo = fixture.componentInstance['flujo'];
    flujo.acepta.set(true);
    flujo.captcha.set('captcha-ok');
    flujo.crearCuenta();
    const alta = backend().expectOne(`${BASE}/auth/ciudadanos/google`);
    expect(alta.request.body).toEqual({ idToken: 'id-token', aceptaAvisoPrivacidad: true, captchaToken: 'captcha-ok' });
    alta.flush(SESION);
    expect(sesiones).toEqual([SESION]);
  });
});
