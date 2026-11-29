import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Estadisticas as DatosEstadisticas } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { BASE, backend, escribir, proveedoresDePrueba, pulsar, texto } from '../../../../testing/utilidades';
import { Estadisticas } from './estadisticas';

const DATOS: DatosEstadisticas = {
  periodoInicio: '2026-11-01',
  periodoFin: '2026-11-28',
  porEstado: [
    { etiqueta: 'Recibido', total: 3 },
    { etiqueta: 'Resuelto', total: 5 },
  ],
  porCategoria: [{ etiqueta: 'Alumbrado público', total: 8 }],
  porArea: [],
  porZona: [{ etiqueta: 'Cabecera', total: 8 }],
  tiempoPromedioAsignacionHoras: 4.25,
  tiempoPromedioResolucionHoras: null,
  enTiempo: 6,
  atrasados: 2,
  reabiertos: 1,
  redirigidos: 0,
};

describe('Estadisticas', () => {
  let fixture: ComponentFixture<Estadisticas>;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
    TestBed.inject(SesionService).iniciar({ accessToken: 'a', refreshToken: 'r', expiraEn: 1, rol: 'coordinacion' });
    fixture = TestBed.createComponent(Estadisticas);
    TestBed.tick();
    backend().expectOne(`${BASE}/institucional/areas`).flush([]);
    escribir(fixture, '#desde', '2026-11-01');
    escribir(fixture, '#hasta', '2026-11-28');
  });

  it('consulta el periodo y muestra indicadores y tablas', async () => {
    backend().expectOne((r) => r.url === `${BASE}/institucional/estadisticas`).flush(DATOS);
    pulsar(fixture, 'Consultar');
    TestBed.tick();
    const peticion = backend().expectOne((r) => r.url === `${BASE}/institucional/estadisticas`);
    expect(peticion.request.params.get('desde')).toBe('2026-11-01');
    expect(peticion.request.params.get('hasta')).toBe('2026-11-28');
    peticion.flush(DATOS);
    await fixture.whenStable();

    expect(texto(fixture)).toContain('8 reportes');
    expect(texto(fixture)).toContain('2 atrasados');
    expect(texto(fixture)).toContain('4.3');
    expect(texto(fixture)).toContain('Alumbrado público');
    expect(texto(fixture)).toContain('Sin datos en el periodo.');
  });

  it('descarga el informe pidiendo el tipo del formato elegido', async () => {
    backend().expectOne((r) => r.url === `${BASE}/institucional/estadisticas`).flush(DATOS);
    await fixture.whenStable();
    URL.createObjectURL = vi.fn(() => 'blob:informe');
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    (fixture.nativeElement.querySelector('input[value="hoja_calculo"]') as HTMLInputElement).click();
    pulsar(fixture, 'Descargar informe');

    const peticion = backend().expectOne(`${BASE}/institucional/informes`);
    expect(peticion.request.headers.get('Accept')).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(peticion.request.body).toEqual({
      periodoInicio: '2026-11-01',
      periodoFin: '2026-11-28',
      areaId: undefined,
      formato: 'hoja_calculo',
    });
    peticion.flush(new Blob(['xlsx']));
    expect(clic).toHaveBeenCalled();
  });

  it('si el informe falla muestra el mensaje aunque el error llegue como archivo', async () => {
    backend().expectOne((r) => r.url === `${BASE}/institucional/estadisticas`).flush(DATOS);
    await fixture.whenStable();
    pulsar(fixture, 'Descargar informe');
    backend()
      .expectOne(`${BASE}/institucional/informes`)
      .flush(new Blob([JSON.stringify({ codigo: 'VALIDACION', mensaje: 'El periodo abarca como máximo 366 días.' })]), {
        status: 400,
        statusText: 'Bad Request',
      });
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Revisa los datos marcados.');
  });
});
