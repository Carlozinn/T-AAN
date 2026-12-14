import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonInput, IonTitle, IonToolbar } from '@ionic/angular';

import { AccesoService } from '@taan/comun/api';
import { Accion } from '@taan/comun/ui/accion';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { Logo } from '@taan/comun/ui/logo';

/**
 * Pide el enlace para restablecer la contraseña (CU-04 FA-01). El enlace del correo abre la web en el
 * navegador, donde se escribe la nueva contraseña.
 */
@Component({
  selector: 'taan-recuperacion',
  imports: [ReactiveFormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonInput, IonButton, ErrorCampo, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/acceso" text="" /></ion-buttons>
        <ion-title>Recupera tu acceso</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <taan-logo />
      @if (solicitud.listo()) {
        <p class="aviso-exito" role="status">
          Si ese correo tiene una cuenta, te enviamos un enlace para crear una nueva contraseña. Ábrelo desde tu correo: se
          abrirá en el navegador.
        </p>
      } @else {
        @if (solicitud.error(); as mensaje) {
          <p class="aviso-error" role="alert">{{ mensaje }}</p>
        }
        <p>Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva contraseña.</p>
        <form [formGroup]="formulario" (ngSubmit)="solicitar()" novalidate>
          <ion-input label="Correo electrónico" labelPlacement="stacked" fill="outline" type="email" autocomplete="email" formControlName="correo" />
          <taan-error-campo [control]="formulario.controls.correo" />
          <ion-button expand="block" type="submit" [disabled]="solicitud.enviando()">Enviar enlace</ion-button>
        </form>
      }
    </ion-content>
  `,
})
export class Recuperacion {
  private readonly auth = inject(AccesoService);
  protected readonly formulario = inject(NonNullableFormBuilder).group({ correo: ['', [Validators.required, Validators.email]] });
  protected readonly solicitud = new Accion();

  protected solicitar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.solicitud.ejecutar(this.auth.solicitarRecuperacion(this.formulario.getRawValue()), this.formulario, () => undefined);
  }
}
