import { inject, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { ReporteResumenCiudadano, ReportesCiudadanosService } from '../api';
import { leerApiError } from '../errores/api-error';
import { mensajeDeError } from '../errores/mensajes-error';

const TAMANO_PAGINA = 20;

/**
 * «Mis reportes» (CU-02), igual en la web y en la app: los reportes propios, del más reciente al
 * más antiguo, por páginas. Se crea en un inicializador de campo del componente.
 */
export class ListaMisReportes {
  private readonly api = inject(ReportesCiudadanosService);
  private siguientePagina = 0;

  readonly reportes = signal<ReporteResumenCiudadano[]>([]);
  readonly hayMas = signal(false);
  readonly cargando = signal(false);
  readonly cargado = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.cargarMas();
  }

  cargarMas(alTerminar?: () => void): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api
      .listarMisReportes(this.siguientePagina, TAMANO_PAGINA)
      .pipe(
        finalize(() => {
          this.cargando.set(false);
          alTerminar?.();
        }),
      )
      .subscribe({
        next: (pagina) => {
          this.reportes.update((actuales) => (pagina.pagina === 0 ? pagina.contenido : [...actuales, ...pagina.contenido]));
          this.siguientePagina = pagina.pagina + 1;
          this.hayMas.set(this.siguientePagina < pagina.totalPaginas);
          this.cargado.set(true);
        },
        error: (e) => this.error.set(mensajeDeError(leerApiError(e))),
      });
  }

  /** Vuelve a la primera página (p. ej. al deslizar para actualizar). */
  recargar(alTerminar?: () => void): void {
    this.siguientePagina = 0;
    this.cargarMas(alTerminar);
  }
}
