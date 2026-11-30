import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { EdicionPerfil } from '@taan/comun/cuenta/edicion-perfil';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { VerPassword } from '../../../compartido/ver-password';

/**
 * Perfil ciudadano (CU-25): corregir nombre, teléfono y avisos por correo, ver el estado de la
 * cuenta, cambiar la contraseña (solo cuentas de correo) y eliminar la cuenta con confirmación.
 */
@Component({
  selector: 'taan-perfil',
  imports: [ReactiveFormsModule, ErrorCampo, VerPassword],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil {
  private readonly router = inject(Router);
  protected readonly edicion = new EdicionPerfil(() =>
    this.router.navigate(['/acceso'], { queryParams: { cuentaEliminada: 1 } }),
  );
}
