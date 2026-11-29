import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';

import { AdministradorService, Senalamiento } from '@taan/comun/api';
import { Accion } from '../../compartido/accion';
import { ErrorCampo } from '../../compartido/error-campo';

type Decision = 'desestimar' | 'suspender' | 'levantar';

const ESTADOS: Record<Senalamiento.EstadoEnum, string> = {
  pendiente: 'Pendientes',
  aceptado: 'Aceptados (cuenta suspendida)',
  desestimado: 'Desestimados',
};

/**
 * Consola de señalamientos (CU-26, RF-043): el administrador desestima o suspende la cuenta señalada
 * y puede levantar una suspensión. Los reportes del ciudadano no se modifican.
 */
@Component({
  selector: 'taan-senalamientos',
  imports: [ReactiveFormsModule, DatePipe, ErrorCampo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Señalamientos de cuentas</h1>
    <div class="campo filtro">
      <label for="filtro-estado">Mostrar</label>
      <select id="filtro-estado" [formControl]="filtroEstado">
        @for (e of estados; track e[0]) {
          <option [value]="e[0]">{{ e[1] }}</option>
        }
      </select>
    </div>
    @if (accion.listo()) {
      <p class="aviso-exito" role="status">Decisión registrada; se avisó al ciudadano cuando corresponde.</p>
    }

    @if (senalamientos.hasValue()) {
      @let pagina = senalamientos.value();
      @for (s of pagina.contenido; track s.id) {
        <article class="tarjeta seccion">
          <h2>Reporte {{ s.folio }} · {{ s.organizacion }}</h2>
          <dl class="datos">
            <div><dt>Ciudadano</dt><dd>{{ s.ciudadano?.nombre ?? 'Cuenta eliminada' }}</dd></div>
            <div><dt>Señalado por</dt><dd>{{ s.senaladoPor }}, el {{ s.creadoEn | date: 'medium' }}</dd></div>
            <div><dt>Motivo</dt><dd>{{ s.motivo }}</dd></div>
            <div><dt>Antecedentes</dt><dd>{{ s.senalamientosPrevios }} señalamiento(s) y {{ s.suspensionesPrevias }} suspensión(es) previas</dd></div>
            @if (s.descripcion) {
              <div><dt>Descripción del reporte</dt><dd>{{ s.descripcion }}</dd></div>
            }
          </dl>

          @if (abierto()?.id === s.id) {
            @let decision = abierto()!.decision;
            @if (accion.error(); as mensaje) {
              <p class="aviso-error" role="alert">{{ mensaje }}</p>
            }
            <form [formGroup]="formulario" (ngSubmit)="confirmar(s, decision)" novalidate>
              <div class="campo">
                <label [for]="'motivo-' + s.id">Motivo de la decisión</label>
                <textarea [id]="'motivo-' + s.id" rows="2" formControlName="motivo"></textarea>
                <taan-error-campo [control]="formulario.controls.motivo" />
              </div>
              @if (decision === 'suspender') {
                <div class="campo">
                  <label [for]="'dias-' + s.id">Días de suspensión</label>
                  <input [id]="'dias-' + s.id" type="number" min="1" max="3650" formControlName="diasSuspension" [attr.aria-describedby]="'dias-ayuda-' + s.id" />
                  <p [id]="'dias-ayuda-' + s.id" class="ayuda">
                    {{ s.suspensionesPrevias === 0 ? 'Obligatorio en la primera suspensión.' : 'Déjalo vacío para una suspensión indefinida (reincidencia).' }}
                  </p>
                  <taan-error-campo [control]="formulario.controls.diasSuspension" />
                </div>
              }
              <div class="acciones">
                <button [class]="decision === 'suspender' ? 'boton-peligro' : 'boton'" type="submit" [disabled]="accion.enviando()">
                  {{ TEXTOS[decision] }}
                </button>
                <button class="boton-secundario" type="button" (click)="abierto.set(null)">Cancelar</button>
              </div>
            </form>
          } @else if (s.ciudadano) {
            <div class="acciones">
              @if (s.estado === 'pendiente') {
                <button class="boton-secundario" type="button" (click)="abrir(s, 'desestimar')">Desestimar</button>
                <button class="boton-peligro" type="button" (click)="abrir(s, 'suspender')">Suspender la cuenta</button>
              } @else if (s.estado === 'aceptado') {
                <button class="boton-secundario" type="button" (click)="abrir(s, 'levantar')">Levantar suspensión</button>
              }
            </div>
          }
        </article>
      } @empty {
        <p class="tarjeta">No hay señalamientos en esta lista.</p>
      }
      @if (pagina.totalPaginas > 1) {
        <nav class="acciones" aria-label="Páginas">
          <button class="boton-secundario" type="button" [disabled]="pagina.pagina === 0" (click)="numeroPagina.set(pagina.pagina - 1)">Anterior</button>
          <span>Página {{ pagina.pagina + 1 }} de {{ pagina.totalPaginas }}</span>
          <button class="boton-secundario" type="button" [disabled]="pagina.pagina + 1 >= pagina.totalPaginas" (click)="numeroPagina.set(pagina.pagina + 1)">
            Siguiente
          </button>
        </nav>
      }
    } @else {
      <p role="status">Cargando señalamientos…</p>
    }
  `,
  styles: `
    .filtro { max-width: 20rem; margin-bottom: 1rem; }
    .datos { display: grid; gap: 0.4rem; margin: 0 0 0.75rem; }
    .datos dt { color: var(--color-suave); font-size: 0.9rem; }
    .datos dd { margin: 0; }
  `,
})
export class Senalamientos {
  private readonly api = inject(AdministradorService);
  protected readonly estados = Object.entries(ESTADOS) as [Senalamiento.EstadoEnum, string][];
  protected readonly TEXTOS: Record<Decision, string> = {
    desestimar: 'Desestimar señalamiento',
    suspender: 'Suspender la cuenta',
    levantar: 'Levantar suspensión',
  };

  protected readonly filtroEstado = new FormControl<Senalamiento.EstadoEnum>('pendiente', { nonNullable: true });
  private readonly estado = toSignal(this.filtroEstado.valueChanges, { initialValue: this.filtroEstado.value });
  protected readonly numeroPagina = signal(0);
  protected readonly senalamientos = rxResource({
    params: () => ({ estado: this.estado(), pagina: this.numeroPagina() }),
    stream: ({ params: p }) => this.api.listarSenalamientos(p.estado, p.pagina, 20),
  });

  protected readonly abierto = signal<{ id: number; decision: Decision } | null>(null);
  protected readonly accion = new Accion();
  protected readonly formulario = inject(NonNullableFormBuilder).group({
    motivo: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
    diasSuspension: new FormControl<number | null>(null, [Validators.min(1), Validators.max(3650)]),
  });

  constructor() {
    this.filtroEstado.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.numeroPagina.set(0));
  }

  protected abrir(s: Senalamiento, decision: Decision): void {
    this.accion.limpiar();
    this.abierto.set({ id: s.id, decision });
    this.formulario.reset();
    const dias = this.formulario.controls.diasSuspension;
    const primera = decision === 'suspender' && s.suspensionesPrevias === 0;
    dias.setValidators(primera ? [Validators.required, Validators.min(1), Validators.max(3650)] : [Validators.min(1), Validators.max(3650)]);
    dias.updateValueAndValidity();
  }

  protected confirmar(s: Senalamiento, decision: Decision): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { motivo, diasSuspension } = this.formulario.getRawValue();
    const peticion: Observable<unknown> =
      decision === 'levantar'
        ? this.api.levantarSuspension(s.ciudadano!.id, { motivo })
        : this.api.resolverSenalamiento(s.id, {
            decision,
            motivo,
            diasSuspension: decision === 'suspender' ? diasSuspension : undefined,
          });
    this.accion.ejecutar(
      peticion,
      this.formulario,
      () => {
        this.abierto.set(null);
        this.senalamientos.reload();
      },
      (error) => error.estado === 409 && this.senalamientos.reload(),
    );
  }
}
