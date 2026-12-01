import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { Perfil as PerfilApi } from '@taan/comun/api';
import { EdicionPerfil } from '@taan/comun/cuenta/edicion-perfil';
import { PerfilCiudadano } from '@taan/comun/cuenta/perfil-ciudadano';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { BASE, backend, enviarFormulario, error, proveedoresDePrueba, pulsar, texto } from '../../../testing/utilidades';
import { AvisosPush } from '../../core/avisos-push';
import { Perfil } from './perfil';

const PERFIL: PerfilApi = {
  nombre: 'Ana',
  correo: 'ana@correo.mx',
  metodoAcceso: 'correo',
  telefono: '2721234567',
  avisosCorreo: true,
  estado: 'activa',
};

describe('Perfil (app)', () => {
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [...proveedoresDePrueba, PerfilCiudadano] });
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol: 'ciudadano' });
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  async function crear(perfil: PerfilApi = PERFIL) {
    const fixture = TestBed.createComponent(Perfil);
    TestBed.tick();
    backend().expectOne(`${BASE}/ciudadano/perfil`).flush(perfil);
    await fixture.whenStable();
    return fixture;
  }
  const edicion = (fixture: Awaited<ReturnType<typeof crear>>) => fixture.componentInstance['edicion'] as EdicionPerfil;

  it('muestra la cuenta y el aviso de suspensión con su motivo', async () => {
    const fixture = await crear({ ...PERFIL, estado: 'suspendida', suspension: { motivo: 'Reportes falsos', hasta: null } });
    expect(texto(fixture)).toContain('ana@correo.mx');
    expect(texto(fixture)).toContain('Tu cuenta está suspendida por tiempo indefinido. Motivo: Reportes falsos.');
  });

  it('guarda nombre, teléfono y avisos', async () => {
    const fixture = await crear();
    expect(edicion(fixture).datos.getRawValue()).toEqual({ nombre: 'Ana', telefono: '2721234567', avisosCorreo: true });
    edicion(fixture).datos.controls.nombre.setValue('Ana López');
    enviarFormulario(fixture, '#datos');
    const peticion = backend().expectOne((r) => r.method === 'PATCH' && r.url === `${BASE}/ciudadano/perfil`);
    expect(peticion.request.body).toEqual({ nombre: 'Ana López', telefono: '2721234567', avisosCorreo: true });
    peticion.flush({ ...PERFIL, nombre: 'Ana López' });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Guardamos tus cambios.');
  });

  it('cambia la contraseña y explica si la actual no coincide', async () => {
    const fixture = await crear();
    edicion(fixture).password.setValue({ passwordActual: 'vieja-123', nuevaPassword: 'nueva-456' });
    enviarFormulario(fixture, '#password');
    const { cuerpo, opciones } = error(400, 'PASSWORD_ACTUAL_INCORRECTA');
    backend().expectOne(`${BASE}/ciudadano/password`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();

    enviarFormulario(fixture, '#password');
    backend()
      .expectOne(`${BASE}/ciudadano/password`)
      .flush({ accessToken: 'a2', refreshToken: 'r2', expiraEn: 900, rol: 'ciudadano' });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Tu contraseña se actualizó.');
    expect(TestBed.inject(SesionService).autenticado()).toBe(true);
  });

  it('las cuentas de Google no tienen cambio de contraseña', async () => {
    const fixture = await crear({ ...PERFIL, metodoAcceso: 'google' });
    expect(texto(fixture)).toContain('Entras con tu cuenta de Google');
    expect(fixture.nativeElement.querySelector('#password')).toBeNull();
  });

  it('eliminar la cuenta exige escribir ELIMINAR; después descarta la sesión y lo avisa en el acceso', async () => {
    const fixture = await crear();
    pulsar(fixture, 'Eliminar mi cuenta');
    await fixture.whenStable();
    edicion(fixture).eliminacion.controls.confirmacion.setValue('eliminar');
    enviarFormulario(fixture, '#eliminacion');
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Escribe ELIMINAR, en mayúsculas');
    backend().expectNone(`${BASE}/ciudadano/cuenta/eliminacion`);

    edicion(fixture).eliminacion.controls.confirmacion.setValue('ELIMINAR');
    enviarFormulario(fixture, '#eliminacion');
    const baja = backend().expectOne(`${BASE}/ciudadano/cuenta/eliminacion`);
    expect(baja.request.body).toEqual({ confirmacion: 'ELIMINAR' });
    baja.flush(null, { status: 204, statusText: 'No Content' });
    expect(TestBed.inject(SesionService).autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith('/acceso?cuentaEliminada=1', { replaceUrl: true });
  });

  it('salir cierra la sesión en el servidor y vuelve al acceso', async () => {
    const fixture = await crear();
    pulsar(fixture, 'Salir');
    backend().expectOne(`${BASE}/auth/cierre`).flush(null, { status: 204, statusText: 'No Content' });
    expect(TestBed.inject(SesionService).autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith('/acceso', { replaceUrl: true });
  });

  it('salir da de baja este celular para los avisos push', async () => {
    const avisos = TestBed.inject(AvisosPush);
    avisos.token.set('token-fcm');
    const fixture = await crear();
    pulsar(fixture, 'Salir');
    const cierre = backend().expectOne(`${BASE}/auth/cierre`);
    expect(cierre.request.body).toEqual({ tokenDispositivo: 'token-fcm' });
    cierre.flush(null, { status: 204, statusText: 'No Content' });
    expect(avisos.token()).toBeNull();
  });
});
