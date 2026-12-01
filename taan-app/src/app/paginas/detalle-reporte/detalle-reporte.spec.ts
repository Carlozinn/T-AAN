import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReporteDetalleCiudadano } from '@taan/comun/api';
import { DetalleMiReporte } from '@taan/comun/reportes/detalle-mi-reporte';
import { BASE, backend, enviarFormulario, error, proveedoresDePrueba, pulsar, texto } from '../../../testing/utilidades';
import { DetalleReporte } from './detalle-reporte';

const URL_DETALLE = `${BASE}/ciudadano/reportes/F-1`;

const detalle = (cambios: Partial<ReporteDetalleCiudadano> = {}): ReporteDetalleCiudadano => ({
  folio: 'F-1',
  estado: 'en_atencion',
  estadoTexto: 'En atención',
  categoria: 'Alumbrado público',
  creadoEn: '2026-11-20T10:00:00Z',
  actualizadoEn: '2026-11-21T10:00:00Z',
  descripcion: 'La lámpara de la esquina no enciende desde hace una semana.',
  ubicacion: { latitud: 18.85, longitud: -97.06 },
  fotos: [],
  organizacion: 'Ayuntamiento de Ixtaczoquitlán',
  area: 'Alumbrado Público',
  historial: [
    { fecha: '2026-11-20T10:00:00Z', estado: 'recibido', estadoTexto: 'Recibido' },
    { fecha: '2026-11-21T10:00:00Z', estado: 'en_atencion', estadoTexto: 'En atención', descripcion: 'Se programó la reparación.' },
  ],
  ...cambios,
});
const resuelto = (permitida = true) =>
  detalle({ estado: 'resuelto', estadoTexto: 'Resuelto', reapertura: { permitida, venceEn: '2026-12-05T10:00:00Z' } });

describe('DetalleReporte (app)', () => {
  let fixture: ComponentFixture<DetalleReporte>;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:foto');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
    fixture = TestBed.createComponent(DetalleReporte);
    fixture.componentRef.setInput('folio', 'F-1');
    TestBed.tick();
  });

  async function responder(reporte: ReporteDetalleCiudadano) {
    backend().expectOne(URL_DETALLE).flush(reporte);
    await fixture.whenStable();
  }

  it('muestra estado, quién lo atiende, historial y descarga las fotos con la sesión', async () => {
    backend()
      .expectOne(URL_DETALLE)
      .flush(detalle({ fotos: [{ id: 7, url: '/archivos/7', tipoMime: 'image/jpeg' }] }));
    // La foto se pide al mostrarse; hasta responderla la pantalla no queda estable.
    const foto = await vi.waitFor(() => {
      TestBed.tick();
      return backend().expectOne(`${BASE}/archivos/7`);
    });
    foto.flush(new Blob(['x'], { type: 'image/jpeg' }));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Folio F-1');
    expect(texto(fixture)).toContain('En atención');
    expect(texto(fixture)).toContain('Ayuntamiento de Ixtaczoquitlán · Alumbrado Público');
    expect(fixture.nativeElement.querySelectorAll('taan-historial li').length).toBe(2);
    expect(texto(fixture)).toContain('Se programó la reparación.');
    expect(fixture.nativeElement.querySelector('img[alt="Fotografía 1 del reporte"]')).not.toBeNull();
    expect(texto(fixture)).not.toContain('¿Se resolvió el problema?');
  });

  it('fuera de alcance (404) lo informa', async () => {
    const { cuerpo, opciones } = error(404, 'NO_ENCONTRADO');
    backend().expectOne(URL_DETALLE).flush(cuerpo, opciones);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No encontramos lo que buscas');
  });

  it('resuelto: el ciudadano confirma la resolución', async () => {
    await responder(resuelto());
    pulsar(fixture, 'Sí, se resolvió');
    backend().expectOne(`${URL_DETALLE}/confirmacion`).flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();
    await responder(resuelto(false));
    expect(texto(fixture)).toContain('Gracias por confirmar');
    expect(texto(fixture)).not.toContain('¿Se resolvió el problema?');
  });

  it('resuelto: el ciudadano lo reabre con un motivo', async () => {
    await responder(resuelto());
    pulsar(fixture, 'No, sigue igual');
    await fixture.whenStable();
    (fixture.componentInstance['detalle'] as DetalleMiReporte).reapertura.controls.motivo.setValue('La lámpara volvió a apagarse.');
    enviarFormulario(fixture);
    const peticion = backend().expectOne(`${URL_DETALLE}/reapertura`);
    expect(peticion.request.body).toEqual({ motivo: 'La lámpara volvió a apagarse.' });
    peticion.flush(detalle({ estado: 'reabierto', estadoTexto: 'Reabierto' }));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Reabierto');
    expect(texto(fixture)).not.toContain('¿Se resolvió el problema?');
  });
  it('resuelto con evidencia: la muestra antes de preguntar si se resolvió', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:evidencia');
    URL.revokeObjectURL = vi.fn();
    backend()
      .expectOne(URL_DETALLE)
      .flush({ ...resuelto(), evidenciasAtencion: [{ id: 9, url: '/archivos/9', tipoMime: 'image/jpeg' }] });
    // La imagen se pide al mostrarse; hasta responderla la pantalla no queda estable.
    const imagen = await vi.waitFor(() => {
      TestBed.tick();
      return backend().expectOne(`${BASE}/archivos/9`);
    });
    imagen.flush(new Blob(['x'], { type: 'image/jpeg' }));
    await fixture.whenStable();

    expect(texto(fixture)).toContain('Evidencia de la atención');
    expect(fixture.nativeElement.querySelector('img[alt="Evidencia 1 de la atención"]')).not.toBeNull();
    expect(texto(fixture).indexOf('Evidencia de la atención')).toBeLessThan(texto(fixture).indexOf('¿Se resolvió el problema?'));
  });

  it('sin evidencia no muestra la sección', async () => {
    await responder(resuelto());
    expect(texto(fixture)).not.toContain('Evidencia de la atención');
  });
});
