import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { Sesion } from '@taan/comun/api';
import { BASE, backend, error, proveedoresDePrueba, pulsar, texto } from '../../testing/utilidades';
import { AccesoGoogle, GOOGLE_CLIENT_ID } from './acceso-google';
import { Captcha } from '@taan/comun/ui/captcha';

const SESION: Sesion = { accessToken: 'a', refreshToken: 'r', expiraEn: 900, rol: 'ciudadano', requiereTelefono: true };

describe('AccesoGoogle', () => {
  let fixture: ComponentFixture<AccesoGoogle>;
  let alResponderGoogle: (respuesta: { credential: string }) => void;
  const sesiones: Sesion[] = [];

  async function crear(clientId: string) {
    sesiones.length = 0;
    window.google = {
      accounts: {
        id: {
          initialize: (opciones) => (alResponderGoogle = opciones.callback),
          renderButton: vi.fn(),
        },
      },
    };
    TestBed.configureTestingModule({ providers: [...proveedoresDePrueba, { provide: GOOGLE_CLIENT_ID, useValue: clientId }] });
    fixture = TestBed.createComponent(AccesoGoogle);
    fixture.componentInstance.sesion.subscribe((s) => sesiones.push(s));
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
  }

  afterEach(() => delete window.google);

  it('sin client ID no se muestra', async () => {
    await crear('');
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });

  it('con el client ID dibuja el botón de Google', async () => {
    await crear('cliente.apps.googleusercontent.com');
    expect(window.google!.accounts.id.renderButton).toHaveBeenCalled();
  });

  it('una cuenta existente entra con el idToken', async () => {
    await crear('cliente.apps.googleusercontent.com');
    alResponderGoogle({ credential: 'id-token' });
    const peticion = backend().expectOne(`${BASE}/auth/ciudadanos/google`);
    expect(peticion.request.body).toEqual({ idToken: 'id-token' });
    peticion.flush(SESION);
    expect(sesiones).toEqual([SESION]);
  });

  it('una cuenta nueva pide aviso y verificación y la crea con el mismo idToken', async () => {
    await crear('cliente.apps.googleusercontent.com');
    alResponderGoogle({ credential: 'id-token' });
    const { cuerpo, opciones } = error(400, 'AVISO_PRIVACIDAD_REQUERIDO');
    backend().expectOne(`${BASE}/auth/ciudadanos/google`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Es tu primera vez con Google');
    expect(fixture.nativeElement.querySelector('.boton').disabled).toBe(true);

    fixture.nativeElement.querySelector('#aviso-google').click();
    (fixture.debugElement.query(By.directive(Captcha)).componentInstance as Captcha).token.emit('captcha-ok');
    await fixture.whenStable();
    pulsar(fixture, 'Crear mi cuenta');

    const alta = backend().expectOne(`${BASE}/auth/ciudadanos/google`);
    expect(alta.request.body).toEqual({ idToken: 'id-token', aceptaAvisoPrivacidad: true, captchaToken: 'captcha-ok' });
    alta.flush(SESION);
    expect(sesiones).toEqual([SESION]);
  });

  it('si el correo ya tiene cuenta con contraseña lo explica', async () => {
    await crear('cliente.apps.googleusercontent.com');
    alResponderGoogle({ credential: 'id-token' });
    const { cuerpo, opciones } = error(400, 'CORREO_REGISTRADO');
    backend().expectOne(`${BASE}/auth/ciudadanos/google`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Ese correo ya tiene una cuenta.');
    expect(sesiones).toEqual([]);
  });
});
