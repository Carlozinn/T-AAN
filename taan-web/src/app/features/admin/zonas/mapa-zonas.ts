import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  effect,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';

import { GeoJsonPoligono, Zona } from '@taan/comun/api';
import { CONFIG_MAPA } from '@taan/comun/mapa/mapa-ubicacion';

/**
 * Mapa de zonas de cobertura (CU-15): muestra las zonas registradas y permite trazar un polígono
 * tocando sus vértices. Leaflet no trae herramientas de dibujo; esto evita depender de un plugin.
 */
@Component({
  selector: 'taan-mapa-zonas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['../../../../../../node_modules/leaflet/dist/leaflet.css'],
  template: `<div #contenedor class="taan-mapa-zonas"></div>`,
  styles: `.taan-mapa-zonas { height: 24rem; border: 1px solid #cbd2d9; border-radius: 0.5rem; z-index: 0; }`,
})
export class MapaZonas {
  /** Zonas registradas, en gris como referencia. */
  readonly zonas = input<Zona[]>([]);
  /** Geometría que se edita; al trazar se reemplaza por el polígono nuevo. */
  readonly geometria = model<GeoJsonPoligono | null>(null);
  /** Con true, cada toque agrega un vértice. */
  readonly trazando = input(false);

  /** Vértices del trazo en curso (útil para mostrar cuántos van). */
  readonly vertices = signal<L.LatLng[]>([]);

  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('contenedor');
  private readonly config = inject(CONFIG_MAPA);
  private mapa: L.Map | undefined;
  private capaZonas: L.GeoJSON | undefined;
  private capaEdicion: L.GeoJSON | undefined;

  constructor() {
    afterNextRender(() => {
      const { centro, zoom, teselas, atribucion } = this.config;
      this.mapa = L.map(this.contenedor().nativeElement).setView([centro.latitud, centro.longitud], zoom - 1);
      L.tileLayer(teselas, { attribution: atribucion, maxZoom: 19 }).addTo(this.mapa);
      this.mapa.on('click', (e: L.LeafletMouseEvent) => this.agregarVertice(e.latlng));
      this.dibujarZonas(this.zonas());
      this.dibujarEdicion(this.geometria());
    });
    effect(() => this.dibujarZonas(this.zonas()));
    effect(() => this.dibujarEdicion(this.geometria()));
    inject(DestroyRef).onDestroy(() => this.mapa?.remove());
  }

  deshacer(): void {
    this.vertices.update((v) => v.slice(0, -1));
    this.publicar();
  }

  borrar(): void {
    this.vertices.set([]);
    this.geometria.set(null);
  }

  private agregarVertice(punto: L.LatLng): void {
    if (!this.trazando()) {
      return;
    }
    this.vertices.update((v) => [...v, punto]);
    this.publicar();
  }

  /** Con 3 o más vértices el trazo ya es un polígono GeoJSON (longitud primero, anillo cerrado). */
  private publicar(): void {
    const v = this.vertices();
    if (v.length < 3) {
      this.geometria.set(null);
      this.dibujarVertices();
      return;
    }
    const anillo = [...v, v[0]].map((p) => [p.lng, p.lat]);
    this.geometria.set({ type: 'Polygon', coordinates: [anillo] });
  }

  private dibujarZonas(zonas: Zona[]): void {
    if (!this.mapa) {
      return;
    }
    this.capaZonas?.remove();
    const conGeometria = zonas.filter((z) => z.geometria);
    this.capaZonas = L.geoJSON(
      conGeometria.map((z) => ({ type: 'Feature', properties: { nombre: z.nombre }, geometry: z.geometria })) as never,
      {
        style: { color: '#52606d', weight: 1, fillOpacity: 0.1 },
        onEachFeature: (f, capa) => capa.bindTooltip(String(f.properties.nombre)),
      },
    ).addTo(this.mapa);
  }

  private dibujarEdicion(geometria: GeoJsonPoligono | null): void {
    if (!this.mapa) {
      return;
    }
    this.capaEdicion?.remove();
    this.capaEdicion = undefined;
    if (geometria) {
      this.capaEdicion = L.geoJSON(geometria as never, { style: { color: '#0b5cad', weight: 3, fillOpacity: 0.2 } }).addTo(
        this.mapa,
      );
      if (!this.vertices().length) {
        this.mapa.fitBounds(this.capaEdicion.getBounds(), { maxZoom: 16 });
      }
    } else {
      this.dibujarVertices();
    }
  }

  /** Con menos de 3 vértices se muestran como puntos para que se vea el avance del trazo. */
  private dibujarVertices(): void {
    if (!this.mapa) {
      return;
    }
    this.capaEdicion?.remove();
    const puntos = this.vertices().map((p) => ({ type: 'Point', coordinates: [p.lng, p.lat] }));
    this.capaEdicion = L.geoJSON({ type: 'GeometryCollection', geometries: puntos } as never, {
      pointToLayer: (_f, latlng) => L.circleMarker(latlng, { radius: 5, color: '#0b5cad' }),
    }).addTo(this.mapa);
  }
}
