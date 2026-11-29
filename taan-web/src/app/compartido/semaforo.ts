import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Semaforo as ColorSemaforo } from '@taan/comun/api';
import { SEMAFOROS } from '@taan/comun/textos/catalogos';

/** Semáforo de antigüedad (RF-041): color, símbolo y texto, nunca solo color (RNF-004). */
@Component({
  selector: 'taan-semaforo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "'semaforo-' + valor()" },
  template: `<span class="punto" aria-hidden="true">{{ simbolo() }}</span>{{ texto() }}`,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 0.35rem; font-weight: 600; font-size: 0.9rem;
      padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid currentColor; }
    .punto { font-size: 0.8rem; }
    :host(.semaforo-verde) { color: #1e7b34; background: #e9f6ec; }
    :host(.semaforo-amarillo) { color: #8a5a00; background: #fff8e6; }
    :host(.semaforo-rojo) { color: #b42318; background: #fdecea; }
    :host(.semaforo-sin_tiempo) { color: #52606d; background: #f5f7fa; }
  `,
})
export class Semaforo {
  readonly valor = input.required<ColorSemaforo>();
  protected readonly texto = computed(() => SEMAFOROS[this.valor()]);
  protected readonly simbolo = computed(() => ({ verde: '●', amarillo: '▲', rojo: '■', sin_tiempo: '○' })[this.valor()]);
}
