import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonInput,
  IonInputPasswordToggle,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { AccesoService, Sesion } from '@taan/comun/api';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { Accion } from '@taan/comun/ui/accion';
import { Captcha } from '@taan/comun/ui/captcha';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { ReenvioVerificacion } from '@taan/comun/ui/reenvio-verificacion';
import { BotonGoogle } from '../../compartido/boton-google';
import { Logo } from '@taan/comun/ui/logo';

/** Registro ciudadano (CU-24): con Google en un paso o con correo, aviso de privacidad y verificación (RNF-022). */
@Component({
  selector: 'taan-registro',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonCheckbox,
    IonButton,
    ErrorCampo,
    Captcha,
    ReenvioVerificacion,
    BotonGoogle,
    Logo,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/acceso" text="" /></ion-buttons>
        <ion-title>Crea tu cuenta</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <taan-logo />
      @if (enviadoA(); as correo) {
        <h1>Revisa tu correo</h1>
        <p role="status">
          Te enviamos un enlace a <strong>{{ correo }}</strong>. Ábrelo para confirmar tu cuenta; después podrás enviar reportes.
        </p>
        <p class="ayuda">¿No te llegó? Revisa la carpeta de correo no deseado o pide otro enlace.</p>
        <taan-reenvio-verificacion [correo]="correo" />
        <p><a routerLink="/acceso">Ir a iniciar sesión</a></p>
      } @else {
        @if (registro.error(); as mensaje) {
          <p class="aviso-error" role="alert">{{ mensaje }}</p>
        }
        <taan-boton-google (sesion)="entrarConGoogle($event)" />
        <form [formGroup]="formulario" (ngSubmit)="registrar()" novalidate>
          <ion-input label="Nombre" labelPlacement="stacked" fill="outline" autocomplete="name" formControlName="nombre" />
          <taan-error-campo [control]="formulario.controls.nombre" />
          <ion-input label="Correo electrónico" labelPlacement="stacked" fill="outline" type="email" autocomplete="email" formControlName="correo" />
          <taan-error-campo [control]="formulario.controls.correo" />
          <ion-input
            label="Contraseña"
            labelPlacement="stacked"
            fill="outline"
            type="password"
            autocomplete="new-password"
            helperText="Al menos 8 caracteres."
            formControlName="password"
          >
            <ion-input-password-toggle slot="end" />
          </ion-input>
          <taan-error-campo [control]="formulario.controls.password" />
          <div class="trampa" aria-hidden="true">
            <label for="campo-auxiliar">No llenes este campo</label>
            <input id="campo-auxiliar" formControlName="campoAuxiliar" tabindex="-1" autocomplete="off" />
          </div>
          <ion-checkbox labelPlacement="end" formControlName="aceptaAvisoPrivacidad">Acepto el aviso de privacidad de T’AAN.</ion-checkbox>
          @if (formulario.controls.aceptaAvisoPrivacidad.touched && formulario.controls.aceptaAvisoPrivacidad.invalid) {
            <span class="error-campo">Para crear tu cuenta necesitas aceptar el aviso de privacidad.</span>
          }
          <taan-captcha (token)="captchaToken.set($event)" />
          @if (faltaCaptcha() && !captchaToken()) {
            <span class="error-campo">Completa la verificación para continuar.</span>
          }
          <ion-button expand="block" type="submit" [disabled]="registro.enviando()">
            {{ registro.enviando() ? 'Creando cuenta…' : 'Crear cuenta' }}
          </ion-button>
        </form>
      }
    </ion-content>
  `,
  styles: `
    ion-input, ion-checkbox, taan-captcha { display: block; margin-top: 0.75rem; }
    ion-button[type='submit'] { margin-top: 1rem; }
  `,
})
export class Registro {
  private readonly auth = inject(AccesoService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly captcha = viewChild(Captcha);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    aceptaAvisoPrivacidad: [false, Validators.requiredTrue],
    campoAuxiliar: [''],
  });
  protected readonly captchaToken = signal<string | null>(null);
  protected readonly faltaCaptcha = signal(false);
  protected readonly registro = new Accion();
  protected readonly enviadoA = signal<string | null>(null);

  protected entrarConGoogle(sesion: Sesion): void {
    this.sesion.iniciar(sesion);
    this.router.navigateByUrl('/', { replaceUrl: true });
  }

  protected registrar(): void {
    const captchaToken = this.captchaToken();
    this.faltaCaptcha.set(!captchaToken);
    if (this.formulario.invalid || !captchaToken) {
      this.formulario.markAllAsTouched();
      return;
    }
    const datos = this.formulario.getRawValue();
    this.registro.ejecutar(
      this.auth.registrarCiudadanoCorreo({ ...datos, captchaToken }),
      this.formulario,
      () => this.enviadoA.set(datos.correo),
      () => this.captcha()?.reiniciar(),
    );
  }
}
