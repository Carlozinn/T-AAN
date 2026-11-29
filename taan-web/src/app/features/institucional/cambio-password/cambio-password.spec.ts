import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { SesionService } from '@taan/comun/sesion/sesion.service';
import { BASE, backend, error, escribir, proveedoresDePrueba, texto } from '../../../../testing/utilidades';
import { CambioPassword } from './cambio-password';

describe('CambioPassword', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
  });

  async function crear(rol: 'coordinacion' | 'administrador', requiereCambioPassword: boolean) {
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol, requiereCambioPassword });
    const fixture = TestBed.createComponent(CambioPassword);
    await fixture.whenStable();
    escribir(fixture, '#password-actual', 'Temporal-123');
    escribir(fixture, '#nueva-password', 'NuevaSegura-456');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    TestBed.tick();
    return fixture;
  }

  it('con credencial temporal: la cambia, quita la marca y entra a la sección', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = await crear('coordinacion', true);
    const peticion = backend().expectOne(`${BASE}/auth/institucional/password`);
    expect(peticion.request.body).toEqual({ passwordActual: 'Temporal-123', nuevaPassword: 'NuevaSegura-456' });
    peticion.flush({ accessToken: 'acceso-2', refreshToken: 'refresco-2', expiraEn: 900, rol: 'coordinacion', requiereCambioPassword: false });
    await fixture.whenStable();

    // Guarda los tokens nuevos de la misma sesión, ya sin la marca temporal.
    expect(TestBed.inject(SesionService).sesion()?.accessToken).toBe('acceso-2');
    expect(TestBed.inject(SesionService).sesion()?.requiereCambioPassword).toBe(false);
    expect(navegar).toHaveBeenCalledWith('/institucional');
  });

  it('no acepta que la nueva sea igual a la temporal', async () => {
    TestBed.inject(SesionService).iniciar({
      accessToken: 'a',
      refreshToken: 'r',
      expiraEn: 1,
      rol: 'personal_area',
      requiereCambioPassword: true,
    });
    const fixture = TestBed.createComponent(CambioPassword);
    await fixture.whenStable();
    escribir(fixture, '#password-actual', 'Temporal-123');
    escribir(fixture, '#nueva-password', 'Temporal-123');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(texto(fixture)).toContain('La nueva contraseña debe ser distinta de la actual.');
    backend().expectNone(`${BASE}/auth/institucional/password`);
    expect(TestBed.inject(SesionService).sesion()?.requiereCambioPassword).toBe(true);
  });

  it('el administrador vuelve a la consola', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await crear('administrador', true);
    backend()
      .expectOne(`${BASE}/auth/institucional/password`)
      .flush({ accessToken: 'a2', refreshToken: 'r2', expiraEn: 900, rol: 'administrador', requiereCambioPassword: false });
    expect(navegar).toHaveBeenCalledWith('/admin');
  });

  it('si la actual no coincide lo informa y conserva la sesión', async () => {
    const fixture = await crear('coordinacion', true);
    const { cuerpo, opciones } = error(400, 'PASSWORD_ACTUAL_INCORRECTA', 'La contraseña actual no coincide.');
    backend().expectOne(`${BASE}/auth/institucional/password`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('La contraseña actual no coincide.');
    expect(TestBed.inject(SesionService).sesion()?.requiereCambioPassword).toBe(true);
  });
});
