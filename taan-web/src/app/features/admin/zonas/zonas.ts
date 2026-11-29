import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AdministradorService, GeoJsonPoligono, Zona } from '@taan/comun/api';
import { Accion } from '../../../compartido/accion';
import { ErrorCampo } from '../../../compartido/error-campo';
import { MapaZonas } from './mapa-zonas';

/** Acepta Polygon o MultiPolygon, solo o dentro de un Feature o FeatureCollection de un elemento. */
export function leerGeoJson(texto: string): GeoJsonPoligono | null {
  try {
    let dato = JSON.parse(texto);
    if (dato?.type === 'FeatureCollection' && dato.features?.length === 1) {
      dato = dato.features[0];
    }
    if (dato?.type === 'Feature') {
      dato = dato.geometry;
    }
    return (dato?.type === 'Polygon' || dato?.type === 'MultiPolygon') && Array.isArray(dato.coordinates) ? dato : null;
  } catch {
    return null;
  }
}

/**
 * Zonas de cobertura (CU-15, CU-16): polígono trazado en el mapa o importado en GeoJSON (p. ej. el
 * Marco Geoestadístico del INEGI), organización receptora por defecto y organizaciones con cobertura.
 */
@Component({
  selector: 'taan-zonas',
  imports: [ReactiveFormsModule, ErrorCampo, MapaZonas],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './zonas.html',
})
export class Zonas {
  private readonly api = inject(AdministradorService);
  protected readonly zonas = rxResource({ stream: () => this.api.listarZonas() });
  protected readonly organizaciones = rxResource({ stream: () => this.api.listarOrganizaciones() });
  private readonly mapa = viewChild.required(MapaZonas);

  protected readonly editando = signal<Zona | null>(null);
  protected readonly geometria = signal<GeoJsonPoligono | null>(null);
  protected readonly trazando = signal(false);
  protected readonly textoGeoJson = new FormControl('', { nonNullable: true });
  protected readonly avisoGeoJson = signal<string | null>(null);
  protected readonly intento = signal(false);
  protected readonly accion = new Accion();

  /** Zona cuya cobertura se edita y organizaciones marcadas. */
  protected readonly coberturaDe = signal<Zona | null>(null);
  protected readonly cobertura = signal<Set<number>>(new Set());

  protected readonly otrasZonas = computed(() => (this.zonas.value() ?? []).filter((z) => z.id !== this.editando()?.id));

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    organizacionReceptoraId: ['', Validators.required],
  });

  protected nombreOrganizacion(id: number): string {
    return (this.organizaciones.value() ?? []).find((o) => o.id === id)?.nombre ?? `#${id}`;
  }

  protected editar(zona: Zona): void {
    this.editando.set(zona);
    this.formulario.reset({ nombre: zona.nombre, organizacionReceptoraId: String(zona.organizacionReceptoraId) });
    this.mapa().borrar();
    this.geometria.set(zona.geometria ?? null);
    this.trazando.set(false);
  }

  protected nueva(): void {
    this.editando.set(null);
    this.formulario.reset();
    this.mapa().borrar();
    this.trazando.set(false);
    this.intento.set(false);
  }

  protected iniciarTrazo(): void {
    this.mapa().borrar();
    this.trazando.set(true);
  }

  protected importar(): void {
    const geometria = leerGeoJson(this.textoGeoJson.value);
    this.avisoGeoJson.set(geometria ? null : 'El texto no es un Polygon o MultiPolygon GeoJSON válido.');
    if (geometria) {
      this.mapa().borrar();
      this.trazando.set(false);
      this.geometria.set(geometria);
    }
  }

  protected guardar(): void {
    this.intento.set(true);
    const geometria = this.geometria();
    if (this.formulario.invalid || (!geometria && !this.editando())) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const editando = this.editando();
    const peticion = editando
      ? this.api.actualizarZona(editando.id, {
          nombre: v.nombre,
          organizacionReceptoraId: Number(v.organizacionReceptoraId),
          geometria: geometria ?? undefined,
        })
      : this.api.crearZona({ nombre: v.nombre, organizacionReceptoraId: Number(v.organizacionReceptoraId), geometria: geometria! });
    this.accion.ejecutar(peticion, this.formulario, () => {
      this.nueva();
      this.zonas.reload();
    });
  }

  protected cambiarActiva(zona: Zona): void {
    this.accion.ejecutar(this.api.actualizarZona(zona.id, { activa: !zona.activa }), null, () => this.zonas.reload());
  }

  protected editarCobertura(zona: Zona): void {
    this.coberturaDe.set(zona);
    this.cobertura.set(new Set(zona.organizacionesConCobertura));
  }

  protected marcar(id: number, marcada: boolean): void {
    this.cobertura.update((actual) => {
      const nueva = new Set(actual);
      if (marcada) {
        nueva.add(id);
      } else {
        nueva.delete(id);
      }
      return nueva;
    });
  }

  protected guardarCobertura(zona: Zona): void {
    this.accion.ejecutar(
      this.api.definirCoberturaZona(zona.id, { organizacionIds: [...this.cobertura()] }),
      null,
      () => {
        this.coberturaDe.set(null);
        this.zonas.reload();
      },
    );
  }
}
