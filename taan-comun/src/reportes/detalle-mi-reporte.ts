import { computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Observable, finalize } from 'rxjs';

import { CanalExterno, MotivoRechazo, ReportesCiudadanosService } from '../api';
import { leerApiError } from '../errores/api-error';
import { marcarErroresDeCampo } from '../errores/errores-formulario';
import { mensajeDeError } from '../errores/mensajes-error';
import { MOTIVOS_RECHAZO } from '../textos/catalogos';

/**
 * Detalle de un reporte propio (CU-02, CU-03, CU-23), igual en la web y en la app. Si está resuelto,
 * el ciudadano confirma o lo reabre una vez. Se crea en un inicializador de campo del componente.
 */
export class DetalleMiReporte {
  private readonly api = inject(ReportesCiudadanosService);

  readonly reporte = rxResource({
    params: () => this.folio(),
    stream: ({ params: folio }) => this.api.obtenerMiReporte(folio),
  });
  readonly errorCarga = computed(() => {
    const error = this.reporte.error();
    return error ? mensajeDeError(leerApiError(error)) : null;
  });
  readonly puedeResponder = computed(() => {
    const reporte = this.reporte.hasValue() ? this.reporte.value() : undefined;
    return reporte?.estado === 'resuelto' && !!reporte.reapertura?.permitida;
  });

  readonly reabriendo = signal(false);
  readonly enviando = signal(false);
  readonly confirmado = signal(false);
  readonly errorAccion = signal<string | null>(null);
  readonly reapertura = new FormGroup({
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(10), Validators.maxLength(1000)],
    }),
  });

  constructor(private readonly folio: () => string) {}

  motivoRechazo(motivo: MotivoRechazo | undefined): string {
    return motivo ? MOTIVOS_RECHAZO[motivo] : '';
  }

  /** Enlace para contactar un canal oficial; los sitios solo con http(s). */
  enlaceCanal(canal: CanalExterno): string | null {
    switch (canal.tipo) {
      case 'telefono':
        return `tel:${canal.valor}`;
      case 'correo':
        return `mailto:${canal.valor}`;
      case 'sitio_web':
        return /^https?:\/\//i.test(canal.valor) ? canal.valor : null;
      default:
        return null;
    }
  }

  confirmar(folio: string): void {
    this.ejecutar(this.api.confirmarResolucion(folio), () => {
      this.confirmado.set(true);
      this.reporte.reload();
    });
  }

  reabrir(folio: string): void {
    if (this.reapertura.invalid) {
      this.reapertura.markAllAsTouched();
      return;
    }
    this.ejecutar(this.api.reabrirReporte(folio, this.reapertura.getRawValue()), (detalle) => {
      this.reabriendo.set(false);
      this.reporte.set(detalle);
    });
  }

  /** Si el estado cambió mientras tanto (409/422), se recarga para mostrar la situación actual. */
  private ejecutar<T>(peticion: Observable<T>, alTerminar: (respuesta: T) => void): void {
    this.enviando.set(true);
    this.errorAccion.set(null);
    peticion.pipe(finalize(() => this.enviando.set(false))).subscribe({
      next: alTerminar,
      error: (e) => {
        const error = leerApiError(e);
        marcarErroresDeCampo(this.reapertura, error);
        this.errorAccion.set(mensajeDeError(error));
        if (error.estado === 409 || error.estado === 422) {
          this.reporte.reload();
        }
      },
    });
  }
}
