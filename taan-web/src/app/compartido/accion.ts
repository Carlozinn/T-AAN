import { signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Observable, finalize } from 'rxjs';

import { ApiError, leerApiError } from '@taan/comun/errores/api-error';
import { marcarErroresDeCampo } from '@taan/comun/errores/errores-formulario';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';

/**
 * Estado de una operación de la pantalla (enviando, listo, error). Los errores VALIDACION se
 * marcan en el formulario; lo capturado nunca se borra al fallar.
 */
export class Accion {
  readonly enviando = signal(false);
  readonly listo = signal(false);
  readonly error = signal<string | null>(null);

  ejecutar<T>(
    peticion: Observable<T>,
    formulario: FormGroup | null,
    alTerminar: (respuesta: T) => void,
    alFallar?: (error: ApiError) => void,
  ): void {
    this.enviando.set(true);
    this.listo.set(false);
    this.error.set(null);
    peticion.pipe(finalize(() => this.enviando.set(false))).subscribe({
      next: (respuesta) => {
        this.listo.set(true);
        alTerminar(respuesta);
      },
      error: (e) => {
        const error = leerApiError(e);
        if (formulario) {
          marcarErroresDeCampo(formulario, error);
        }
        this.error.set(mensajeDeError(error));
        alFallar?.(error);
      },
    });
  }

  limpiar(): void {
    this.listo.set(false);
    this.error.set(null);
  }
}
