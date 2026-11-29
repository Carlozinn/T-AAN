import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { EstadoReporte, ReportesInstitucionalesService, Semaforo as ColorSemaforo } from '@taan/comun/api';
import { leerApiError } from '@taan/comun/errores/api-error';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { ESTADOS, SEMAFOROS } from '@taan/comun/textos/catalogos';
import { agruparCategorias } from '../../../compartido/categorias';
import { Semaforo } from '../../../compartido/semaforo';

const TAMANO_PAGINA = 20;

/**
 * Bandeja institucional (CU-05): el personal de área ve su área; la coordinación, toda su
 * organización. Los filtros viven en la URL para conservarlos al volver del detalle.
 */
@Component({
  selector: 'taan-bandeja',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, Semaforo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bandeja.html',
})
export class Bandeja {
  // Query params.
  readonly estado = input<EstadoReporte>();
  readonly semaforo = input<ColorSemaforo>();
  readonly areaId = input<string>();
  readonly categoriaId = input<string>();
  readonly desde = input<string>();
  readonly hasta = input<string>();
  readonly texto = input<string>();
  readonly pagina = input<string>();

  private readonly api = inject(ReportesInstitucionalesService);
  private readonly router = inject(Router);
  private readonly sesion = inject(SesionService);
  protected readonly esCoordinacion = computed(() => this.sesion.rol() === 'coordinacion');

  protected readonly estados = Object.entries(ESTADOS) as [EstadoReporte, string][];
  protected readonly semaforos = Object.entries(SEMAFOROS) as [ColorSemaforo, string][];
  protected readonly ESTADOS = ESTADOS;

  protected readonly areas = rxResource({ stream: () => this.api.listarAreasInstitucional() });
  protected readonly categorias = rxResource({ stream: () => this.api.listarCategoriasInstitucional() });
  protected readonly gruposCategorias = computed(() => agruparCategorias(this.categorias.value() ?? [], true));

  protected readonly filtros = inject(NonNullableFormBuilder).group({
    estado: [''],
    semaforo: [''],
    areaId: [''],
    categoriaId: [''],
    desde: [''],
    hasta: [''],
    texto: [''],
  });

  private readonly numeroPagina = computed(() => Number(this.pagina() ?? 0) || 0);
  protected readonly resultado = rxResource({
    params: () => ({
      estado: this.estado(),
      semaforo: this.semaforo(),
      areaId: this.areaId(),
      categoriaId: this.categoriaId(),
      desde: this.desde(),
      hasta: this.hasta(),
      texto: this.texto(),
      pagina: this.numeroPagina(),
    }),
    stream: ({ params: p }) =>
      this.api.buscarReportes(
        p.estado ? [p.estado] : undefined,
        p.areaId ? Number(p.areaId) : undefined,
        p.categoriaId ? Number(p.categoriaId) : undefined,
        p.semaforo,
        p.desde || undefined,
        p.hasta || undefined,
        p.texto || undefined,
        p.pagina,
        TAMANO_PAGINA,
      ),
  });
  protected readonly error = computed(() => {
    const error = this.resultado.error();
    return error ? mensajeDeError(leerApiError(error)) : null;
  });

  constructor() {
    effect(() =>
      this.filtros.setValue({
        estado: this.estado() ?? '',
        semaforo: this.semaforo() ?? '',
        areaId: this.areaId() ?? '',
        categoriaId: this.categoriaId() ?? '',
        desde: this.desde() ?? '',
        hasta: this.hasta() ?? '',
        texto: this.texto() ?? '',
      }),
    );
  }

  protected buscar(): void {
    const valores = this.filtros.getRawValue();
    const queryParams = Object.fromEntries(Object.entries(valores).map(([clave, valor]) => [clave, valor || null]));
    this.router.navigate([], { queryParams: { ...queryParams, pagina: null } });
  }

  protected limpiar(): void {
    this.router.navigate([], { queryParams: {} });
  }

  protected irAPagina(pagina: number): void {
    this.router.navigate([], { queryParams: { pagina: pagina || null }, queryParamsHandling: 'merge' });
  }
}
