import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Logotipo de T'AAN. «completo» (con eslogan) va centrado sobre el título de las pantallas de acceso;
 * «encabezado» (sin eslogan) va en la barra del portal y del panel. Las imágenes están en
 * public/marca de taan-web y de taan-app (Angular no publica recursos de fuera del proyecto).
 */
@Component({
  selector: 'taan-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'variante()' },
  template: `<img [src]="src()" alt="T'AAN" />`,
  styles: `
    :host { display: block; }
    img { display: block; width: auto; max-width: 100%; }
    :host(.completo) { margin-bottom: 1rem; }
    :host(.completo) img { height: 190px; margin: 0 auto; }
    :host(.encabezado) img { height: 60px; }
    @media (max-width: 600px) {
      :host(.completo) img { height: 120px; }
    }
  `,
})
export class Logo {
  readonly variante = input<'completo' | 'encabezado'>('completo');

  protected readonly src = computed(() =>
    this.variante() === 'completo' ? 'marca/logo-taan.png' : 'marca/logo-taan-sin-eslogan.png',
  );
}
