import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { AccesoService } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { Accion } from '../../../compartido/accion';
import { ErrorCampo } from '../../../compartido/error-campo';
import { distintaDe } from '../../../compartido/validadores';
import { VerPassword } from '../../../compartido/ver-password';

/**
 * Cambio de contraseña institucional (CU-04). Es obligatorio mientras la credencial sea temporal
 * (requiereCambioPassword); al terminar se entra a la sección del rol.
 */
@Component({
  selector: 'taan-cambio-password',
  imports: [ReactiveFormsModule, ErrorCampo, VerPassword],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="tarjeta contenedor-angosto">
      <h1>Cambiar contraseña</h1>
      @if (obligatorio()) {
        <p class="aviso" role="status">Tu contraseña es temporal. Crea una nueva para continuar.</p>
      }
      @if (cambio.listo() && !obligatorio()) {
        <p class="aviso-exito" role="status">Tu contraseña se actualizó.</p>
      }
      @if (cambio.error(); as mensaje) {
        <p class="aviso-error" role="alert">{{ mensaje }}</p>
      }
      <form [formGroup]="formulario" (ngSubmit)="cambiar()" novalidate>
        <div class="campo">
          <label for="password-actual">Contraseña actual</label>
          <taan-ver-password>
            <input
              #campo
              id="password-actual"
              type="password"
              formControlName="passwordActual"
              autocomplete="current-password"
              aria-describedby="password-actual-error"
              [attr.aria-invalid]="formulario.controls.passwordActual.touched && formulario.controls.passwordActual.invalid"
            />
          </taan-ver-password>
          <taan-error-campo id="password-actual-error" [control]="formulario.controls.passwordActual" />
        </div>
        <div class="campo">
          <label for="nueva-password">Nueva contraseña</label>
          <taan-ver-password>
            <input
              #campo
              id="nueva-password"
              type="password"
              formControlName="nuevaPassword"
              autocomplete="new-password"
              aria-describedby="nueva-password-ayuda nueva-password-error"
              [attr.aria-invalid]="formulario.controls.nuevaPassword.touched && formulario.controls.nuevaPassword.invalid"
            />
          </taan-ver-password>
          <p id="nueva-password-ayuda" class="ayuda">Al menos 8 caracteres.</p>
          <taan-error-campo id="nueva-password-error" [control]="formulario.controls.nuevaPassword" />
        </div>
        <div>
          <button class="boton" type="submit" [disabled]="cambio.enviando()">Guardar contraseña</button>
        </div>
      </form>
    </section>
  `,
  styles: `.contenedor-angosto { max-width: 32rem; margin: 0 auto; }`,
})
export class CambioPassword {
  private readonly auth = inject(AccesoService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    passwordActual: ['', Validators.required],
    nuevaPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), distintaDe('passwordActual')]],
  });
  protected readonly cambio = new Accion();
  protected readonly obligatorio = computed(() => !!this.sesion.sesion()?.requiereCambioPassword);

  protected cambiar(): void {
    this.formulario.controls.nuevaPassword.updateValueAndValidity();
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const obligatorio = this.obligatorio();
    // El backend devuelve tokens nuevos de esta sesión, ya sin la marca de credencial temporal.
    this.cambio.ejecutar(this.auth.cambiarPasswordInstitucional(this.formulario.getRawValue()), this.formulario, (nueva) => {
      this.sesion.iniciar(nueva);
      this.formulario.reset();
      if (obligatorio) {
        this.router.navigateByUrl(this.sesion.rol() === 'administrador' ? '/admin' : '/institucional');
      }
    });
  }
}
