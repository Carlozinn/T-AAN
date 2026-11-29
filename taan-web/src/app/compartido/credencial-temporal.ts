import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

import { CredencialTemporal } from '@taan/comun/api';

/**
 * Muestra una sola vez la contraseña temporal de una cuenta institucional recién creada o
 * restablecida. Quien la recibe debe cambiarla en su primer acceso.
 */
@Component({
  selector: 'taan-credencial-temporal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="aviso-exito" role="status">
      <p>
        Cuenta de <strong>{{ credencial().usuario.nombre }}</strong> ({{ credencial().usuario.correo }}).
        Contraseña temporal: <code>{{ credencial().passwordTemporal }}</code>
      </p>
      <p class="ayuda">
        Entrégala por un medio seguro: no se volverá a mostrar y deberá cambiarse en el primer acceso.
      </p>
      <button class="boton-secundario" type="button" (click)="copiar()">{{ copiada() ? 'Copiada' : 'Copiar contraseña' }}</button>
    </div>
  `,
})
export class CredencialTemporalAviso {
  readonly credencial = input.required<CredencialTemporal>();
  protected readonly copiada = signal(false);

  protected copiar(): void {
    navigator.clipboard?.writeText(this.credencial().passwordTemporal).then(() => this.copiada.set(true));
  }
}
