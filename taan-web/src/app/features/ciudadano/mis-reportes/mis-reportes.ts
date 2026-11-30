import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ListaMisReportes } from '@taan/comun/reportes/lista-mis-reportes';

/** «Mis reportes» (CU-02): los reportes propios, del más reciente al más antiguo, por páginas. */
@Component({
  selector: 'taan-mis-reportes',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mis-reportes.html',
  styleUrl: './mis-reportes.scss',
})
export class MisReportes {
  protected readonly lista = new ListaMisReportes();
}
