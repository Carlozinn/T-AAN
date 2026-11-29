import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { Sesion } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { BASE, backend, error, escribir, proveedoresDePrueba, texto } from '../../../../testing/utilidades';
import { Acceso } from './acceso';

const SESION: Sesion = { accessToken: 'a', refreshToken: 'r', expiraEn: 900, rol: 'ciudadano' };

describe('Acceso', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
  });

  async function crear(volver?: string) {
    const fixture = TestBed.createComponent(Acceso);
    if (volver) {
      fixture.componentRef.setInput('volver', volver);
    }
    await fixture.whenStable();
    return fixture;
  }

  async function entrar(fixture: Awaited<ReturnType<typeof crear>>) {
    escribir(fixture, '#correo', 'ana@correo.mx');
    escribir(fixture, '#password', 'secreta123');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    TestBed.tick();
  }

  it('permite mostrar y ocultar la contraseña', async () => {
    const fixture = await crear();
    const campo = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    const boton = fixture.nativeElement.querySelector('taan-ver-password button') as HTMLButtonElement;
    expect(campo.type).toBe('password');
    boton.click();
    await fixture.whenStable();
    expect(campo.type).toBe('text');
    expect(boton.getAttribute('aria-pressed')).toBe('true');
    expect(boton.textContent).toContain('Ocultar');
    boton.click();
    expect(campo.type).toBe('password');
  });

  it('ofrece el acceso institucional para el personal', async () => {
    const fixture = await crear();
    const enlace = fixture.nativeElement.querySelector('a[href="/institucional/acceso"]') as HTMLAnchorElement;
    expect(enlace.textContent).toContain('Entra al panel institucional');
  });

  it('sin datos marca los campos y no llama al backend', async () => {
    const fixture = await crear();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Este dato es obligatorio.');
    backend().expectNone(`${BASE}/auth/ciudadanos/sesion`);
  });

  it('inicia sesión y vuelve a la página pedida (p. ej. el enlace del correo)', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = await crear('/mis-reportes/F-1');
    await entrar(fixture);

    const peticion = backend().expectOne(`${BASE}/auth/ciudadanos/sesion`);
    expect(peticion.request.body).toEqual({ correo: 'ana@correo.mx', password: 'secreta123' });
    peticion.flush(SESION);

    expect(TestBed.inject(SesionService).sesion()).toEqual(SESION);
    expect(navegar).toHaveBeenCalledWith('/mis-reportes/F-1');
  });

  it('sin destino seguro va a reportar', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = await crear('https://otro.mx');
    await entrar(fixture);
    backend().expectOne(`${BASE}/auth/ciudadanos/sesion`).flush(SESION);
    expect(navegar).toHaveBeenCalledWith('/reportar');
  });

  describe('modo institucional', () => {
    async function entrarInstitucional(rol: Sesion['rol'], volver?: string) {
      const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      const fixture = TestBed.createComponent(Acceso);
      fixture.componentRef.setInput('institucional', true);
      if (volver) {
        fixture.componentRef.setInput('volver', volver);
      }
      await fixture.whenStable();
      await entrar(fixture);
      backend().expectOne(`${BASE}/auth/institucional/sesion`).flush({ ...SESION, rol });
      return { navegar, fixture };
    }

    it('usa el endpoint institucional y no ofrece registro ni recuperación ciudadana', async () => {
      const { fixture } = await entrarInstitucional('coordinacion');
      expect(texto(fixture)).toContain('Acceso institucional');
      expect(texto(fixture)).not.toContain('Crea una');
      expect(texto(fixture)).toContain('Pide a la coordinación');
      expect(fixture.nativeElement.querySelector('a[href="/acceso"]')).not.toBeNull();
    });

    it('cada rol va a su sección', async () => {
      expect((await entrarInstitucional('personal_area')).navegar).toHaveBeenCalledWith('/institucional');
    });

    it('el administrador va a la consola', async () => {
      expect((await entrarInstitucional('administrador')).navegar).toHaveBeenCalledWith('/admin');
    });

    it('vuelve a la página pedida solo si es de su sección', async () => {
      expect((await entrarInstitucional('coordinacion', '/institucional/reportes/F-1')).navegar).toHaveBeenCalledWith(
        '/institucional/reportes/F-1',
      );
    });

    it('ignora un destino de otra sección', async () => {
      expect((await entrarInstitucional('personal_area', '/admin/zonas')).navegar).toHaveBeenCalledWith('/institucional');
    });
  });

  it('después de eliminar la cuenta lo confirma', async () => {
    const fixture = TestBed.createComponent(Acceso);
    fixture.componentRef.setInput('cuentaEliminada', '1');
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Tu cuenta se eliminó.');
  });

  it('muestra el mensaje del backend si las credenciales no coinciden', async () => {
    const fixture = await crear();
    await entrar(fixture);
    const { cuerpo, opciones } = error(400, 'CREDENCIALES_INVALIDAS', 'Revisa tu correo y contraseña.');
    backend().expectOne(`${BASE}/auth/ciudadanos/sesion`).flush(cuerpo, opciones);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Revisa tu correo y contraseña.');
    expect(TestBed.inject(SesionService).autenticado()).toBe(false);
  });
});
