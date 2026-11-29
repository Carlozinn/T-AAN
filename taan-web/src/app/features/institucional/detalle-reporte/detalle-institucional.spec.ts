import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReporteDetalleInstitucional } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { BASE, backend, error, escribir, proveedoresDePrueba, pulsar, texto } from '../../../../testing/utilidades';
import { DetalleInstitucional } from './detalle-institucional';

const URL = `${BASE}/institucional/reportes/F-1`;

const detalle = (cambios: Partial<ReporteDetalleInstitucional> = {}): ReporteDetalleInstitucional => ({
  folio: 'F-1',
  estado: 'recibido',
  categoria: 'Alumbrado público',
  categoriaSugerida: 'Alumbrado público',
  area: 'Alumbrado',
  organizacion: 'Ayuntamiento de Ixtaczoquitlán',
  creadoEn: '2026-11-20T10:00:00Z',
  fechaUltimoEstado: '2026-11-20T10:00:00Z',
  semaforo: 'amarillo',
  posibleContenidoNoValido: false,
  contadorDuplicados: 0,
  reabierto: false,
  descripcion: 'La lámpara no enciende.',
  ciudadano: { nombre: 'Ana López', telefono: '2721234567' },
  fotos: [],
  evidenciasAtencion: [],
  historial: [
    { fecha: '2026-11-20T10:00:00Z', accion: 'registro', estadoNuevo: 'recibido', visibleCiudadano: true },
    {
      fecha: '2026-11-20T11:00:00Z',
      accion: 'justificacion_rechazo',
      observaciones: 'Revisión interna',
      visibleCiudadano: false,
      usuario: { id: 2, nombre: 'Coord' },
    },
  ],
  ...cambios,
});

describe('DetalleInstitucional', () => {
  let fixture: ComponentFixture<DetalleInstitucional>;

  async function crear(reporte: ReporteDetalleInstitucional, rol: 'coordinacion' | 'personal_area' = 'personal_area') {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol });
    fixture = TestBed.createComponent(DetalleInstitucional);
    fixture.componentRef.setInput('folio', 'F-1');
    TestBed.tick();
    backend().expectOne(URL).flush(reporte);
    backend().expectOne(`${BASE}/institucional/categorias`).flush([{ id: 7, nombre: 'Alumbrado público', activa: true }]);
    backend().expectOne(`${BASE}/institucional/areas`).flush([
      { id: 3, nombre: 'Alumbrado', activa: true },
      { id: 4, nombre: 'Obras', activa: true },
    ]);
    await fixture.whenStable();
  }

  const confirmar = () => {
    fixture.nativeElement.querySelector('aside form').dispatchEvent(new Event('submit'));
    TestBed.tick();
  };

  const elegir = (selector: string, valor: string) => {
    const select = fixture.nativeElement.querySelector(selector) as HTMLSelectElement;
    select.value = valor;
    select.dispatchEvent(new Event('change'));
  };

  it('muestra ciudadano, semáforo e historial con las notas internas marcadas', async () => {
    await crear(detalle());
    expect(texto(fixture)).toContain('Ana López');
    expect(fixture.nativeElement.querySelector('a[href="tel:2721234567"]')).not.toBeNull();
    expect(texto(fixture)).toContain('Por vencer');
    const nota = fixture.nativeElement.querySelector('.nota-interna') as HTMLElement;
    expect(nota.textContent).toContain('Nota interna');
    expect(nota.textContent).toContain('Justificación del rechazo');
    expect(nota.textContent).toContain('Por Coord');
  });

  it('valida con la categoría final elegida y muestra el resultado', async () => {
    await crear(detalle());
    pulsar(fixture, 'Validar');
    await fixture.whenStable();
    elegir('#categoria-final', '7');
    confirmar();
    const peticion = backend().expectOne(`${URL}/validacion`);
    expect(peticion.request.body).toEqual({ categoriaFinalId: 7 });
    peticion.flush(detalle({ estado: 'asignado' }));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('El reporte se validó.');
    expect(texto(fixture)).toContain('Iniciar atención');
  });

  it('rechazar exige motivo público y justificación interna', async () => {
    await crear(detalle());
    pulsar(fixture, 'Rechazar');
    await fixture.whenStable();
    confirmar();
    await fixture.whenStable();
    backend().expectNone(`${URL}/rechazo`);
    expect(texto(fixture)).toContain('Este dato es obligatorio.');

    elegir('#motivo-publico', 'ya_atendido');
    escribir(fixture, '#texto-accion', 'Ya se reparó la lámpara el lunes.');
    confirmar();
    const peticion = backend().expectOne(`${URL}/rechazo`);
    expect(peticion.request.body).toEqual({
      motivoPublico: 'ya_atendido',
      textoPublico: undefined,
      justificacion: 'Ya se reparó la lámpara el lunes.',
    });
    peticion.flush(detalle({ estado: 'rechazado' }));
  });

  it('ante 409 TRANSICION_INVALIDA lo explica y recarga el reporte', async () => {
    await crear(detalle({ estado: 'asignado' }));
    pulsar(fixture, 'Iniciar atención');
    await fixture.whenStable();
    confirmar();
    const { cuerpo, opciones } = error(409, 'TRANSICION_INVALIDA');
    backend().expectOne(`${URL}/inicio-atencion`).flush(cuerpo, opciones);
    TestBed.tick();
    backend().expectOne(URL).flush(detalle({ estado: 'en_atencion' }));
    await fixture.whenStable();

    expect(texto(fixture)).toContain('Este reporte ya cambió de estado.');
    expect(texto(fixture)).toContain('Registrar resolución');
  });

  it('resolver sube primero la evidencia y después registra la resolución', async () => {
    await crear(detalle({ estado: 'en_atencion' }));
    pulsar(fixture, 'Registrar resolución');
    await fixture.whenStable();
    const entrada = fixture.nativeElement.querySelector('#evidencias') as HTMLInputElement;
    Object.defineProperty(entrada, 'files', { value: [new File(['x'], 'antes.jpg', { type: 'image/jpeg' })] });
    entrada.dispatchEvent(new Event('change'));
    escribir(fixture, '#texto-accion', 'Se cambió la lámpara.');
    confirmar();

    const evidencia = backend().expectOne(`${URL}/evidencias`);
    expect((evidencia.request.body as FormData).get('archivo')).toBeInstanceOf(File);
    backend().expectNone(`${URL}/resolucion`);
    evidencia.flush({ id: 9, url: '/archivos/9', tipoMime: 'image/jpeg' });

    const resolucion = backend().expectOne(`${URL}/resolucion`);
    expect(resolucion.request.body).toEqual({ observacionCierre: 'Se cambió la lámpara.' });
    resolucion.flush(detalle({ estado: 'resuelto' }));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('El reporte quedó resuelto.');
  });

  it('reasignar exige justificación y envía el área', async () => {
    await crear(detalle({ estado: 'asignado' }));
    pulsar(fixture, 'Reasignar a otra área');
    await fixture.whenStable();
    elegir('#area', '4');
    confirmar();
    await fixture.whenStable();
    backend().expectNone(`${URL}/asignacion`);

    escribir(fixture, '#texto-accion', 'Corresponde a Obras.');
    confirmar();
    const peticion = backend().expectOne(`${URL}/asignacion`);
    expect(peticion.request.body).toEqual({ areaId: 4, justificacion: 'Corresponde a Obras.' });
    peticion.flush(detalle({ estado: 'asignado', area: 'Obras' }));
  });

  it('redirigir carga los destinos posibles y después ya no ofrece acciones', async () => {
    await crear(detalle());
    pulsar(fixture, 'Redirigir a otra organización');
    backend()
      .expectOne(`${URL}/organizaciones-redireccion`)
      .flush([{ id: 5, nombre: 'CFE', nivelParticipacion: 'externa' }]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('CFE (externa)');

    elegir('#destino', '5');
    escribir(fixture, '#texto-accion', 'El alumbrado de esa calle es de CFE.');
    confirmar();
    const peticion = backend().expectOne(`${URL}/redireccion`);
    expect(peticion.request.body).toMatchObject({ organizacionDestinoId: 5, justificacion: 'El alumbrado de esa calle es de CFE.' });
    peticion.flush(detalle({ estado: 'canalizacion_externa', ciudadano: null }));
    await fixture.whenStable();

    expect(texto(fixture)).toContain('ya no forma parte de la bandeja');
    expect(texto(fixture)).toContain('No hay acciones disponibles');
  });

  it('señalar la cuenta no cambia el estado y recarga el detalle', async () => {
    await crear(detalle());
    pulsar(fixture, 'Señalar posible abuso de la cuenta');
    await fixture.whenStable();
    escribir(fixture, '#texto-accion', 'Envía reportes falsos repetidamente.');
    confirmar();
    backend().expectOne(`${URL}/senalamientos`).flush({});
    TestBed.tick();
    backend().expectOne(URL).flush(detalle());
    await fixture.whenStable();
    expect(texto(fixture)).toContain('El señalamiento se envió al administrador');
  });
});
