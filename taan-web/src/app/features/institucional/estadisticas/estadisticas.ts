import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { Conteo, IndicadoresEInformesService, ReportesInstitucionalesService, SolicitudInforme } from '@taan/comun/api';
import { leerApiError, leerApiErrorDeBlob } from '@taan/comun/errores/api-error';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';
import { SesionService } from '@taan/comun/sesion/sesion.service';

/** El cliente generado pide JSON por omisión: el Accept debe coincidir con el formato pedido. */
const TIPOS = {
  pdf: { mime: 'application/pdf', extension: 'pdf' },
  hoja_calculo: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: 'xlsx' },
} as const;

const fecha = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Estadísticas e informes (CU-10): indicadores del periodo y descarga en PDF u hoja de cálculo,
 * sin datos personales. El personal de área solo obtiene los de su área (lo decide el backend).
 */
@Component({
  selector: 'taan-estadisticas',
  imports: [ReactiveFormsModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './estadisticas.html',
  styleUrl: './estadisticas.scss',
})
export class Estadisticas {
  private readonly api = inject(IndicadoresEInformesService);
  private readonly reportes = inject(ReportesInstitucionalesService);
  private readonly sesion = inject(SesionService);
  protected readonly esCoordinacion = computed(() => this.sesion.rol() === 'coordinacion');

  protected readonly areas = rxResource({ stream: () => this.reportes.listarAreasInstitucional() });
  protected readonly formulario = inject(NonNullableFormBuilder).group({
    desde: [fecha(new Date(Date.now() - 29 * 86_400_000)), Validators.required],
    hasta: [fecha(new Date()), Validators.required],
    areaId: [''],
    formato: ['pdf' as SolicitudInforme.FormatoEnum],
  });

  /** Periodo consultado; cambia solo al pulsar «Consultar». */
  private readonly consulta = signal(this.formulario.getRawValue());
  protected readonly estadisticas = rxResource({
    params: () => this.consulta(),
    stream: ({ params: c }) => this.api.obtenerEstadisticas(c.desde, c.hasta, c.areaId ? Number(c.areaId) : undefined),
  });
  protected readonly error = computed(() => {
    const error = this.estadisticas.error();
    return error ? mensajeDeError(leerApiError(error)) : null;
  });
  protected readonly total = computed(() =>
    this.estadisticas.hasValue() ? this.estadisticas.value().porEstado.reduce((s, c) => s + c.total, 0) : 0,
  );

  protected readonly descargando = signal(false);
  protected readonly errorInforme = signal<string | null>(null);

  protected consultar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.consulta.set(this.formulario.getRawValue());
  }

  protected descargar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { desde, hasta, areaId, formato } = this.formulario.getRawValue();
    const tipo = TIPOS[formato];
    this.descargando.set(true);
    this.errorInforme.set(null);
    this.api
      .generarInforme(
        { periodoInicio: desde, periodoFin: hasta, areaId: areaId ? Number(areaId) : undefined, formato },
        'body',
        false,
        { httpHeaderAccept: tipo.mime },
      )
      .pipe(finalize(() => this.descargando.set(false)))
      .subscribe({
        next: (archivo) => guardar(archivo, `informe-taan-${desde}-a-${hasta}.${tipo.extension}`),
        error: async (e) => this.errorInforme.set(mensajeDeError(await leerApiErrorDeBlob(e))),
      });
  }

  protected readonly tablas = computed(() => {
    if (!this.estadisticas.hasValue()) {
      return [];
    }
    const e = this.estadisticas.value();
    const tablas: { titulo: string; columna: string; filas: Conteo[] }[] = [
      { titulo: 'Por estado', columna: 'Estado', filas: e.porEstado },
      { titulo: 'Por categoría', columna: 'Categoría', filas: e.porCategoria },
      { titulo: 'Por área', columna: 'Área', filas: e.porArea },
      { titulo: 'Por zona', columna: 'Zona', filas: e.porZona },
    ];
    return tablas;
  });
}

function guardar(archivo: Blob, nombre: string): void {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}
