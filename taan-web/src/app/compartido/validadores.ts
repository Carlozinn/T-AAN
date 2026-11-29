import { ValidatorFn } from '@angular/forms';

/**
 * La nueva contraseña debe ser distinta de la actual (incluida la credencial temporal). Compara con
 * el control hermano indicado; se reevalúa al enviar el formulario.
 */
export function distintaDe(campoActual: string): ValidatorFn {
  return (control) => {
    const actual = control.parent?.get(campoActual)?.value;
    return control.value && actual && control.value === actual ? { igualALaActual: true } : null;
  };
}
