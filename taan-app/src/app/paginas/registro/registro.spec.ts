import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { Captcha } from '@taan/comun/ui/captcha';
import { GoogleNativo } from '../../core/nativo/google-nativo.service';
import { BASE, backend, enviarFormulario, error, proveedoresDePrueba, texto } from '../../../testing/utilidades';
import { Registro } from './registro';

describe('Registro (app)', () => {
  let fixture: ComponentFixture<Registro>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [...proveedoresDePrueba, { provide: GoogleNativo, useValue: { disponible: false } }],
    });
    fixture = TestBed.createComponent(Registro);
    await fixture.whenStable();
    fixture.componentInstance['formulario'].patchValue({
      nombre: 'Ana López',
      correo: 'ana@correo.mx',
      password: 'secreta123',
      aceptaAvisoPrivacidad: true,
    });
  });

  const resolverCaptcha = (token: string) =>
    (fixture.debugElement.query(By.directive(Captcha)).componentInstance as Captcha).token.emit(token);

  it('sin la verificación antiabuso no envía el registro', async () => {
    enviarFormulario(fixture);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Completa la verificación para continuar.');
    backend().expectNone(`${BASE}/auth/ciudadanos/registro`);
  });

  it('envía los datos con el captcha y el campo trampa vacío, y pide revisar el correo', async () => {
    resolverCaptcha('captcha-ok');
    enviarFormulario(fixture);
    const peticion = backend().expectOne(`${BASE}/auth/ciudadanos/registro`);
    expect(peticion.request.body).toEqual({
      nombre: 'Ana López',
      correo: 'ana@correo.mx',
      password: 'secreta123',
      aceptaAvisoPrivacidad: true,
      campoAuxiliar: '',
      captchaToken: 'captcha-ok',
    });
    peticion.flush(null, { status: 202, statusText: 'Accepted' });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Te enviamos un enlace a ana@correo.mx');
    expect(texto(fixture)).toContain('Enviar un nuevo enlace');
  });

  it('si el correo ya existe lo informa y conserva lo capturado', async () => {
    resolverCaptcha('captcha-ok');
    enviarFormulario(fixture);
    const { cuerpo, opciones } = error(409, 'CORREO_REGISTRADO');
    backend().expectOne(`${BASE}/auth/ciudadanos/registro`).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Ese correo ya tiene una cuenta.');
    expect(fixture.componentInstance['formulario'].controls.nombre.value).toBe('Ana López');
  });
});
