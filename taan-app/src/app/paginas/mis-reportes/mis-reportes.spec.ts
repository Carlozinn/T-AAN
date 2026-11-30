import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { ReporteResumenCiudadano } from '@taan/comun/api';
import { BASE, backend, proveedoresDePrueba, pulsar, texto } from '../../../testing/utilidades';
import { MisReportes } from './mis-reportes';

const reporte = (folio: string): ReporteResumenCiudadano => ({
  folio,
  estado: 'en_atencion',
  estadoTexto: 'En atención',
  categoria: 'Alumbrado público',
  creadoEn: '2026-11-20T10:00:00Z',
  actualizadoEn: '2026-11-21T10:00:00Z',
});
const pagina = (contenido: ReporteResumenCiudadano[], numero = 0, totalPaginas = 1) => ({
  contenido,
  pagina: numero,
  tamano: 20,
  totalElementos: contenido.length,
  totalPaginas,
});
const URL_PAGINA = (n: number) => `${BASE}/ciudadano/reportes?pagina=${n}&tamano=20`;

describe('MisReportes (app)', () => {
  let fixture: ComponentFixture<MisReportes>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
    fixture = TestBed.createComponent(MisReportes);
    TestBed.tick();
  });

  it('lista los reportes con su estado en texto y enlace al detalle; carga más páginas', async () => {
    backend().expectOne(URL_PAGINA(0)).flush(pagina([reporte('F-1')], 0, 2));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Folio F-1');
    expect(texto(fixture)).toContain('En atención');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (fixture.nativeElement.querySelector('ion-item') as HTMLElement).click();
    expect(String(navegar.mock.calls[0][0])).toBe('/mis-reportes/F-1');

    pulsar(fixture, 'Ver más reportes');
    backend().expectOne(URL_PAGINA(1)).flush(pagina([reporte('F-2')], 1, 2));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('ion-item').length).toBe(2);
    expect(texto(fixture)).not.toContain('Ver más reportes');
  });

  it('al volver a la pestaña consulta otra vez desde la primera página', async () => {
    backend().expectOne(URL_PAGINA(0)).flush(pagina([reporte('F-1')]));
    await fixture.whenStable();
    fixture.componentInstance.ionViewWillEnter();
    backend().expectOne(URL_PAGINA(0)).flush(pagina([reporte('F-3'), reporte('F-1')]));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('ion-item').length).toBe(2);
    expect(texto(fixture)).toContain('Folio F-3');
  });

  it('sin reportes invita a reportar', async () => {
    backend().expectOne(URL_PAGINA(0)).flush(pagina([]));
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Aún no tienes reportes');
    expect(texto(fixture)).toContain('Reportar un problema');
  });
});
