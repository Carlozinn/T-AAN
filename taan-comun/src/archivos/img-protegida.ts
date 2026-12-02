import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { ArchivosService } from '../api';

/**
 * Muestra una fotografía o evidencia de GET /archivos/{id}. Esa ruta exige «Bearer», que un
 * <img src> no envía, así que la imagen se descarga como blob (con el interceptor) y se muestra con un object URL.
 */
@Component({
  selector: 'taan-img-protegida',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (src(); as url) {
      <img [src]="url" [alt]="alt()" />
    } @else if (imagen.error()) {
      <p>No pudimos cargar la imagen.</p>
    } @else {
      <p aria-live="polite">Cargando imagen…</p>
    }
  `,
  styles: `
    img { display: block; max-width: 100%; height: auto; border-radius: 0.5rem; }
  `,
})
export class ImgProtegida {
  readonly archivoId = input.required<number>();
  readonly alt = input.required<string>();

  private readonly archivos = inject(ArchivosService);
  protected readonly imagen = rxResource({
    params: () => this.archivoId(),
    stream: ({ params: id }) => this.archivos.descargarArchivo(id),
  });
  protected readonly src = signal<string | null>(null);

  constructor() {
    effect((alLimpiar) => {
      const blob = this.imagen.hasValue() ? this.imagen.value() : undefined;
      if (!blob) {
        this.src.set(null);
        return;
      }
      const url = URL.createObjectURL(blob);
      this.src.set(url);
      alLimpiar(() => URL.revokeObjectURL(url));
    });
  }
}
