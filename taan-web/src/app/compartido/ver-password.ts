import { ChangeDetectionStrategy, Component, ElementRef, contentChild, signal } from '@angular/core';

/**
 * Envuelve un campo de contraseña (marcado con #campo) y agrega un botón para mostrarla u
 * ocultarla, útil para revisar lo escrito sin equivocarse (RNF-002).
 */
@Component({
  selector: 'taan-ver-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-content />
    <button class="boton-secundario" type="button" [attr.aria-pressed]="visible()" (click)="alternar()">
      {{ visible() ? 'Ocultar' : 'Mostrar' }}<span class="solo-lector"> contraseña</span>
    </button>
  `,
  styles: `
    :host { display: flex; gap: 0.5rem; align-items: stretch; }
    :host ::ng-deep input { flex: 1; min-width: 0; }
    button { padding: 0.4rem 0.8rem; }
    .solo-lector { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class VerPassword {
  private readonly campo = contentChild.required<ElementRef<HTMLInputElement>>('campo');
  protected readonly visible = signal(false);

  protected alternar(): void {
    this.visible.update((v) => !v);
    this.campo().nativeElement.type = this.visible() ? 'text' : 'password';
  }
}
