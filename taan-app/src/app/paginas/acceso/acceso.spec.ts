import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { Sesion } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { GoogleNativo } from '../../core/nativo/google-nativo.service';
import { BASE, backend, enviarFormulario, error, proveedoresDePrueba, texto } from '../../../testing/utilidades';
import { Acceso } from './acceso';

const SESION: Sesion = { accessToken: 'a', refreshToken: 'r', expiraEn: 900, rol: 'ciudadano' };

describe('Acceso (app)', () => {
  let fixture: ComponentFixture<Acceso>;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [...proveedoresDePrueba, { provide: GoogleNativo, useValue: { disponible: false } }],
    });
    fixture = TestBed.createComponent(Acceso);
    await fixture.whenStable();
  });

  const llenar = () =>
    fixture.componentInstance['formulario'].setValue({ correo: 'ana@correo.mx', password: 'secreta123' });

  it('sin datos marca los campos y no llama al backend', async () => {
    enviarFormulario(fixture);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Este dato es obligatorio.');
    backend().expectNone(`${BASE}/auth/ciudadanos/sesion`);
  });

  it('inicia sesión con correo y entra a la app', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    llenar();
    enviarFormulario(fixture);
    const peticion = backend().expectOne(`${BASE}/auth/ciudadanos/sesion`);
    expect(peticion.request.body).toEqual({ correo: 'ana@correo.mx', password: 'secreta123' });
    peticion.flush(SESION);

    expect(TestBed.inject(SesionService).sesion()).toEqual(SESION);
    expect(navegar).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('muestra el mensaje del backend si las credenciales no coinciden', async () => {
    llenar();
    enviarFormulario(fixture);
    const { cuerpo, opciones } = error(400, 'CREDENCIALES_INVALIDAS', 'Revisa tu correo y contraseña.');
    backend().expectOne(`${BASE}/auth/ciudadanos/sesion`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Revisa tu correo y contraseña.');
    expect(TestBed.inject(SesionService).autenticado()).toBe(false);
  });

  it('sin client ID de Google no muestra el botón', () => {
    expect(texto(fixture)).not.toContain('Continuar con Google');
  });

  it('tras eliminar la cuenta lo confirma', async () => {
    fixture.componentRef.setInput('cuentaEliminada', '1');
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Tu cuenta se eliminó.');
  });
});
