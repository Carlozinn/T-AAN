import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import * as L from 'leaflet';

import { BASE, backend, escribir, proveedoresDePrueba, pulsar, texto } from '../../../../testing/utilidades';
import { MapaZonas } from './mapa-zonas';
import { Zonas, leerGeoJson } from './zonas';

const POLIGONO = {
  type: 'Polygon',
  coordinates: [
    [
      [-97.09, 18.82],
      [-97.03, 18.82],
      [-97.03, 18.88],
      [-97.09, 18.82],
    ],
  ],
};

describe('leerGeoJson', () => {
  it('acepta Polygon, MultiPolygon y un Feature o FeatureCollection de un elemento', () => {
    expect(leerGeoJson(JSON.stringify(POLIGONO))).toEqual(POLIGONO);
    expect(leerGeoJson(JSON.stringify({ type: 'Feature', geometry: POLIGONO }))).toEqual(POLIGONO);
    expect(leerGeoJson(JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: POLIGONO }] }))).toEqual(
      POLIGONO,
    );
  });

  it('rechaza texto inválido u otras geometrías', () => {
    expect(leerGeoJson('no es json')).toBeNull();
    expect(leerGeoJson(JSON.stringify({ type: 'Point', coordinates: [1, 2] }))).toBeNull();
  });
});

describe('Zonas', () => {
  let fixture: ComponentFixture<Zonas>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: proveedoresDePrueba });
    fixture = TestBed.createComponent(Zonas);
    TestBed.tick();
    backend()
      .expectOne(`${BASE}/admin/zonas`)
      .flush([{ id: 1, nombre: 'Cabecera', organizacionReceptoraId: 1, organizacionesConCobertura: [1], activa: true, geometria: POLIGONO }]);
    backend()
      .expectOne(`${BASE}/admin/organizaciones`)
      .flush([
        { id: 1, nombre: 'Ayuntamiento', nivelParticipacion: 'integrada', plazoReaperturaDias: 7, activa: true },
        { id: 2, nombre: 'CFE', nivelParticipacion: 'externa', plazoReaperturaDias: 7, activa: true },
      ]);
    await fixture.whenStable();
  });

  const elegir = (selector: string, valor: string) => {
    const select = fixture.nativeElement.querySelector(selector) as HTMLSelectElement;
    select.value = valor;
    select.dispatchEvent(new Event('change'));
  };

  const enviar = () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    TestBed.tick();
  };

  it('sin delimitación no crea la zona', async () => {
    escribir(fixture, '#zona-nombre', 'Norte');
    elegir('#zona-receptora', '1');
    enviar();
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Traza o importa la delimitación de la zona.');
    backend().expectNone((r) => r.method === 'POST');
  });

  it('crea una zona trazada en el mapa (vértices tocados → polígono GeoJSON cerrado)', async () => {
    escribir(fixture, '#zona-nombre', 'Norte');
    elegir('#zona-receptora', '1');
    pulsar(fixture, 'Trazar en el mapa');
    await fixture.whenStable();
    const mapa = fixture.debugElement.query(By.directive(MapaZonas)).componentInstance as MapaZonas;
    const leaflet = mapa['mapa'] as L.Map;
    for (const [lat, lng] of [
      [18.9, -97.1],
      [18.9, -97.0],
      [18.95, -97.05],
    ]) {
      leaflet.fire('click', { latlng: L.latLng(lat, lng) });
    }
    await fixture.whenStable();
    expect(texto(fixture)).toContain('3 vértice(s)');

    enviar();
    const alta = backend().expectOne((r) => r.method === 'POST');
    expect(alta.request.body).toEqual({
      nombre: 'Norte',
      organizacionReceptoraId: 1,
      geometria: {
        type: 'Polygon',
        coordinates: [
          [
            [-97.1, 18.9],
            [-97.0, 18.9],
            [-97.05, 18.95],
            [-97.1, 18.9],
          ],
        ],
      },
    });
    alta.flush({ id: 2, nombre: 'Norte', organizacionReceptoraId: 1, organizacionesConCobertura: [], activa: true });
  });

  it('crea una zona importando GeoJSON', async () => {
    escribir(fixture, '#zona-nombre', 'INEGI');
    elegir('#zona-receptora', '1');
    escribir(fixture, '#zona-geojson', JSON.stringify({ type: 'Feature', geometry: POLIGONO }));
    pulsar(fixture, 'Usar este GeoJSON');
    enviar();
    const alta = backend().expectOne((r) => r.method === 'POST');
    expect(alta.request.body.geometria).toEqual(POLIGONO);
    alta.flush({ id: 3, nombre: 'INEGI', organizacionReceptoraId: 1, organizacionesConCobertura: [], activa: true });
  });

  it('define las organizaciones con cobertura de una zona', async () => {
    pulsar(fixture, 'Cobertura');
    await fixture.whenStable();
    const casillas = fixture.nativeElement.querySelectorAll('.lista-casillas input') as NodeListOf<HTMLInputElement>;
    expect(casillas[0].checked).toBe(true);
    casillas[1].click();
    pulsar(fixture, 'Guardar cobertura');
    const peticion = backend().expectOne(`${BASE}/admin/zonas/1/organizaciones`);
    expect(peticion.request.body).toEqual({ organizacionIds: [1, 2] });
    peticion.flush({ id: 1, nombre: 'Cabecera', organizacionReceptoraId: 1, organizacionesConCobertura: [1, 2], activa: true });
  });
});
