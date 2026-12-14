import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonInputPasswordToggle, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';

import { AccesoService, Sesion } from '@taan/comun/api';
import { leerApiError } from '@taan/comun/errores/api-error';
import { marcarErroresDeCampo } from '@taan/comun/errores/errores-formulario';
import { mensajeDeError } from '@taan/comun/errores/mensajes-error';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { BotonGoogle } from '../../compartido/boton-google';
import { Logo } from '@taan/comun/ui/logo';

/** Inicio de sesión ciudadano (CU-04): Google como opción principal y correo como alternativa (RNF-001). */
@Component({
  selector: 'taan-acceso',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonButton,
    ErrorCampo,
    BotonGoogle,
    Logo,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header><ion-toolbar><ion-title>T’AAN</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <taan-logo />
      <h1>Inicia sesión</h1>
      @if (cuentaEliminada()) {
        <p class="aviso-exito" role="status">Tu cuenta se eliminó. Tus reportes se conservan sin tus datos personales.</p>
      }
      @if (error(); as mensaje) {
        <p class="aviso-error" role="alert">{{ mensaje }}</p>
      }
      <taan-boton-google (sesion)="entrarCon($event)" />
      <form [formGroup]="formulario" (ngSubmit)="entrar()" novalidate>
        <ion-input label="Correo electrónico" labelPlacement="stacked" fill="outline" type="email" autocomplete="email" formControlName="correo" />
        <taan-error-campo [control]="formulario.controls.correo" />
        <ion-input label="Contraseña" labelPlacement="stacked" fill="outline" type="password" autocomplete="current-password" formControlName="password">
          <ion-input-password-toggle slot="end" />
        </ion-input>
        <taan-error-campo [control]="formulario.controls.password" />
        <ion-button expand="block" type="submit" [disabled]="enviando()">{{ enviando() ? 'Entrando…' : 'Entrar' }}</ion-button>
      </form>
      <p><a routerLink="/recuperacion">¿Olvidaste tu contraseña?</a></p>
      <p>¿Aún no tienes cuenta? <a routerLink="/registro">Crea una</a></p>
    </ion-content>
  `,
  styles: `
    ion-input { margin-top: 0.75rem; }
    ion-button[type='submit'] { margin-top: 1rem; }
  `,
})
export class Acceso {
  /** ?cuentaEliminada=1 al llegar desde el perfil tras eliminar la cuenta. */
  readonly cuentaEliminada = input<string>();
  private readonly auth = inject(AccesoService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    correo: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected entrar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.auth
      .iniciarSesionCiudadano(this.formulario.getRawValue())
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: (sesion) => this.entrarCon(sesion),
        error: (e) => {
          const error = leerApiError(e);
          marcarErroresDeCampo(this.formulario, error);
          this.error.set(mensajeDeError(error));
        },
      });
  }

  protected entrarCon(sesion: Sesion): void {
    this.sesion.iniciar(sesion);
    this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
