import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonButton,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonInput,
  IonInputPasswordToggle,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { EdicionPerfil } from '@taan/comun/cuenta/edicion-perfil';
import { SesionService } from '@taan/comun/sesion/sesion.service';
import { ErrorCampo } from '@taan/comun/ui/error-campo';
import { AvisosPush } from '../../core/avisos-push';

/**
 * Perfil (CU-25), con la lógica de la web: datos de la cuenta, aviso de suspensión, cambio de
 * contraseña (solo cuentas de correo), eliminación de la cuenta y salir.
 */
@Component({
  selector: 'taan-perfil',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonCheckbox,
    IonButton,
    ErrorCampo,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header><ion-toolbar><ion-title>Mi perfil</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      @let e = edicion;
      @if (e.perfil.perfil(); as p) {
        @if (e.suspension(); as texto) {
          <p class="aviso" role="status">{{ texto }} Puedes consultar tus reportes, pero no crear ni reabrir reportes.</p>
        }

        <section aria-labelledby="titulo-datos">
          <h2 id="titulo-datos">Tus datos</h2>
          <p class="ayuda">
            Correo: <strong>{{ p.correo }}</strong>
            @if (p.metodoAcceso === 'google') {
              (entras con Google)
            }
          </p>
          @if (e.guardado.listo()) {
            <p class="aviso-exito" role="status">Guardamos tus cambios.</p>
          }
          @if (e.guardado.error(); as mensaje) {
            <p class="aviso-error" role="alert">{{ mensaje }}</p>
          }
          <form id="datos" [formGroup]="e.datos" (ngSubmit)="e.guardar()" novalidate>
            <ion-input label="Nombre" labelPlacement="stacked" fill="outline" autocomplete="name" formControlName="nombre" />
            <taan-error-campo [control]="e.datos.controls.nombre" />
            <ion-input
              label="Teléfono"
              labelPlacement="stacked"
              fill="outline"
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              helperText="10 dígitos, sin espacios. Solo se usa si el área necesita más datos."
              formControlName="telefono"
            />
            <taan-error-campo [control]="e.datos.controls.telefono" />
            <ion-checkbox labelPlacement="end" formControlName="avisosCorreo">Recibir por correo los avisos sobre mis reportes</ion-checkbox>
            <ion-button expand="block" type="submit" [disabled]="e.guardado.enviando()">Guardar cambios</ion-button>
          </form>
        </section>

        <section aria-labelledby="titulo-password">
          <h2 id="titulo-password">Contraseña</h2>
          @if (p.metodoAcceso === 'google') {
            <p>Entras con tu cuenta de Google, así que no usas una contraseña de T’AAN.</p>
          } @else {
            @if (e.cambioPassword.listo()) {
              <p class="aviso-exito" role="status">Tu contraseña se actualizó.</p>
            }
            @if (e.cambioPassword.error(); as mensaje) {
              <p class="aviso-error" role="alert">{{ mensaje }}</p>
            }
            <form id="password" [formGroup]="e.password" (ngSubmit)="e.cambiarPassword()" novalidate>
              <ion-input
                label="Contraseña actual"
                labelPlacement="stacked"
                fill="outline"
                type="password"
                autocomplete="current-password"
                formControlName="passwordActual"
              >
                <ion-input-password-toggle slot="end" />
              </ion-input>
              <taan-error-campo [control]="e.password.controls.passwordActual" />
              <ion-input
                label="Nueva contraseña"
                labelPlacement="stacked"
                fill="outline"
                type="password"
                autocomplete="new-password"
                helperText="Al menos 8 caracteres."
                formControlName="nuevaPassword"
              >
                <ion-input-password-toggle slot="end" />
              </ion-input>
              <taan-error-campo [control]="e.password.controls.nuevaPassword" />
              <ion-button expand="block" type="submit" [disabled]="e.cambioPassword.enviando()">Cambiar contraseña</ion-button>
            </form>
          }
        </section>

        <section aria-labelledby="titulo-eliminar">
          <h2 id="titulo-eliminar">Eliminar mi cuenta</h2>
          <p>
            Se borran tu nombre, correo y teléfono, y dejas de recibir avisos. Tus reportes se conservan sin tus datos
            personales para que las instituciones puedan seguir atendiéndolos. Esta acción no se puede deshacer.
          </p>
          @if (!e.confirmandoBaja()) {
            <ion-button expand="block" fill="outline" color="danger" (click)="e.confirmandoBaja.set(true)">Eliminar mi cuenta</ion-button>
          } @else {
            @if (e.baja.error(); as mensaje) {
              <p class="aviso-error" role="alert">{{ mensaje }}</p>
            }
            <form id="eliminacion" [formGroup]="e.eliminacion" (ngSubmit)="e.eliminar()" novalidate>
              <ion-input label="Para confirmar, escribe ELIMINAR" labelPlacement="stacked" fill="outline" autocomplete="off" formControlName="confirmacion" />
              @if (e.eliminacion.controls.confirmacion.touched && e.eliminacion.controls.confirmacion.invalid) {
                <span class="error-campo" role="alert">Escribe ELIMINAR, en mayúsculas, para confirmar.</span>
              }
              <ion-button expand="block" type="submit" color="danger" [disabled]="e.baja.enviando()">Eliminar definitivamente</ion-button>
              <ion-button expand="block" fill="clear" (click)="e.confirmandoBaja.set(false)">Cancelar</ion-button>
            </form>
          }
        </section>
      } @else {
        <p role="status">Cargando tu perfil…</p>
      }
      <ion-button class="salir" expand="block" fill="outline" (click)="salir()">Salir</ion-button>
    </ion-content>
  `,
  styles: `
    section { margin-bottom: 1.5rem; }
    h2 { font-size: 1.1rem; }
    ion-input, ion-checkbox { display: block; margin-top: 0.75rem; }
    ion-button[type='submit'] { margin-top: 1rem; }
  `,
})
export class Perfil {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosPush);
  protected readonly edicion = new EdicionPerfil(() => this.router.navigateByUrl('/acceso?cuentaEliminada=1', { replaceUrl: true }));

  /** Al salir, el backend da de baja este celular: deja de recibir avisos de la cuenta (RF-034). */
  protected salir(): void {
    this.sesion.salir({ tokenDispositivo: this.avisos.token() ?? undefined }).subscribe(() => {
      this.avisos.token.set(null);
      this.router.navigateByUrl('/acceso', { replaceUrl: true });
    });
  }
}
