import { TestBed } from '@angular/core/testing';

import { BASE, backend, enviarFormulario, proveedoresDePrueba, texto } from '../../../testing/utilidades';
import { Recuperacion } from './recuperacion';

describe('Recuperacion (app)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: proveedoresDePrueba }));

  it('pide el enlace y responde igual exista o no la cuenta', async () => {
    const fixture = TestBed.createComponent(Recuperacion);
    await fixture.whenStable();
    fixture.componentInstance['formulario'].setValue({ correo: 'ana@correo.mx' });
    enviarFormulario(fixture);
    const peticion = backend().expectOne(`${BASE}/auth/ciudadanos/recuperacion`);
    expect(peticion.request.body).toEqual({ correo: 'ana@correo.mx' });
    peticion.flush(null, { status: 202, statusText: 'Accepted' });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Si ese correo tiene una cuenta');
  });
});
