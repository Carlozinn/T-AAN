import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { ImgProtegida } from '@taan/comun/archivos/img-protegida';
import { DetalleMiReporte } from '@taan/comun/reportes/detalle-mi-reporte';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { Historial } from '@taan/comun/ui/historial';

/**
 * Detalle de un reporte propio (CU-02, CU-03, CU-23). Es el destino de los enlaces que el backend
 * envía por correo (/mis-reportes/{folio}). Si está resuelto, el ciudadano confirma o lo reabre una vez.
 */
@Component({
  selector: 'taan-detalle-reporte',
  imports: [RouterLink, DatePipe, ReactiveFormsModule, ImgProtegida, Historial, ErrorCampo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle-reporte.html',
  styleUrl: './detalle-reporte.scss',
})
export class DetalleReporte {
  /** Parámetro de ruta :folio. */
  readonly folio = input.required<string>();
  protected readonly detalle = new DetalleMiReporte(this.folio);
}
