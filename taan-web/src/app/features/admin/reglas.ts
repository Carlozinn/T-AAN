import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AdministradorService, Regla } from '@taan/comun/api';
import { Accion } from '../../compartido/accion';
import { ErrorCampo } from '../../compartido/error-campo';

/**
 * Reglas de canalización (CU-16): zona + categoría → organización, con prioridad y vigencia. El
 * área destino la fija cada coordinación al confirmar su correspondencia (CU-22).
 */
@Component({
  selector: 'taan-reglas',
  imports: [ReactiveFormsModule, DatePipe, ErrorCampo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Reglas de canalización</h1>
    @if (accion.error(); as mensaje) {
      <p class="aviso-error" role="alert">{{ mensaje }}</p>
    }
    @if (accion.listo()) {
      <p class="aviso-exito" role="status">Cambios guardados.</p>
    }

    <section class="tarjeta seccion" aria-labelledby="titulo-form-regla">
      <h2 id="titulo-form-regla">{{ editando() ? 'Editar regla #' + editando()!.id : 'Nueva regla' }}</h2>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
        <div class="rejilla">
          @if (!editando()) {
            <div class="campo">
              <label for="regla-zona">Zona</label>
              <select id="regla-zona" formControlName="zonaId">
                <option value="">Elige una zona</option>
                @for (z of zonas.value() ?? []; track z.id) {
                  <option [value]="z.id">{{ z.nombre }}</option>
                }
              </select>
              <taan-error-campo [control]="formulario.controls.zonaId" />
            </div>
            <div class="campo">
              <label for="regla-categoria">Categoría</label>
              <select id="regla-categoria" formControlName="categoriaId">
                <option value="">Elige una categoría</option>
                @for (c of categorias.value() ?? []; track c.id) {
                  <option [value]="c.id">{{ c.nombre }}</option>
                }
              </select>
              <taan-error-campo [control]="formulario.controls.categoriaId" />
            </div>
            <div class="campo">
              <label for="regla-org">Organización destino</label>
              <select id="regla-org" formControlName="organizacionId">
                <option value="">Elige una organización</option>
                @for (o of organizaciones.value() ?? []; track o.id) {
                  <option [value]="o.id">{{ o.nombre }}</option>
                }
              </select>
              <taan-error-campo [control]="formulario.controls.organizacionId" />
            </div>
            <div class="campo">
              <label for="regla-desde">Vigente desde</label>
              <input id="regla-desde" type="date" formControlName="vigenteDesde" />
            </div>
          }
          <div class="campo">
            <label for="regla-prioridad">Prioridad</label>
            <input id="regla-prioridad" type="number" formControlName="prioridad" aria-describedby="regla-prioridad-ayuda" />
            <p id="regla-prioridad-ayuda" class="ayuda">Desempata cuando dos reglas aplican.</p>
          </div>
          <div class="campo">
            <label for="regla-hasta">Vigente hasta (opcional)</label>
            <input id="regla-hasta" type="date" formControlName="vigenteHasta" />
          </div>
        </div>
        <div class="acciones">
          <button class="boton" type="submit" [disabled]="accion.enviando()">{{ editando() ? 'Guardar cambios' : 'Crear regla' }}</button>
          @if (editando()) {
            <button class="boton-secundario" type="button" (click)="nueva()">Cancelar</button>
          }
        </div>
      </form>
    </section>

    <div class="campo filtro">
      <label for="filtro-zona">Ver reglas de la zona</label>
      <select id="filtro-zona" [formControl]="filtroZona">
        <option value="">Todas las zonas</option>
        @for (z of zonas.value() ?? []; track z.id) {
          <option [value]="z.id">{{ z.nombre }}</option>
        }
      </select>
    </div>

    <div class="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th scope="col">Zona</th>
            <th scope="col">Categoría</th>
            <th scope="col">Organización</th>
            <th scope="col">Área</th>
            <th scope="col">Prioridad</th>
            <th scope="col">Vigencia</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="ayuda">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (r of reglas.value() ?? []; track r.id) {
            <tr>
              <td>{{ nombre(zonas.value(), r.zonaId) }}</td>
              <td>{{ nombre(categorias.value(), r.categoriaId) }}</td>
              <td>{{ nombre(organizaciones.value(), r.organizacionId) }}</td>
              <td>{{ r.areaId ? 'Definida por la coordinación' : 'Sin área' }}</td>
              <td>{{ r.prioridad }}</td>
              <td>{{ r.vigenteDesde | date: 'mediumDate' }} – {{ r.vigenteHasta ? (r.vigenteHasta | date: 'mediumDate') : 'sin fin' }}</td>
              <td>{{ r.activa ? 'Activa' : 'Inactiva' }}</td>
              <td class="acciones">
                <button class="boton-enlace" type="button" (click)="editar(r)">Editar</button>
                <button class="boton-enlace" type="button" (click)="cambiarActiva(r)">{{ r.activa ? 'Desactivar' : 'Activar' }}</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8">No hay reglas.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `.filtro { max-width: 20rem; margin-bottom: 0.75rem; }`,
})
export class Reglas {
  private readonly api = inject(AdministradorService);
  protected readonly zonas = rxResource({ stream: () => this.api.listarZonas() });
  protected readonly categorias = rxResource({ stream: () => this.api.listarCategorias() });
  protected readonly organizaciones = rxResource({ stream: () => this.api.listarOrganizaciones() });

  protected readonly filtroZona = new FormControl('', { nonNullable: true });
  private readonly zonaFiltrada = toSignal(this.filtroZona.valueChanges, { initialValue: '' });
  protected readonly reglas = rxResource({
    params: () => this.zonaFiltrada(),
    stream: ({ params: zona }) => this.api.listarReglas(zona ? Number(zona) : undefined),
  });

  protected readonly editando = signal<Regla | null>(null);
  protected readonly accion = new Accion();
  protected readonly formulario = inject(NonNullableFormBuilder).group({
    zonaId: ['', Validators.required],
    categoriaId: ['', Validators.required],
    organizacionId: ['', Validators.required],
    prioridad: [0],
    vigenteDesde: [''],
    vigenteHasta: [''],
  });

  protected nombre(lista: { id: number; nombre: string }[] | undefined, id: number): string {
    return lista?.find((x) => x.id === id)?.nombre ?? `#${id}`;
  }

  protected editar(r: Regla): void {
    this.editando.set(r);
    for (const campo of ['zonaId', 'categoriaId', 'organizacionId'] as const) {
      this.formulario.controls[campo].disable();
    }
    this.formulario.patchValue({ prioridad: r.prioridad, vigenteHasta: r.vigenteHasta?.slice(0, 10) ?? '' });
  }

  protected nueva(): void {
    this.editando.set(null);
    this.formulario.enable();
    this.formulario.reset();
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const editando = this.editando();
    const peticion = editando
      ? this.api.actualizarRegla(editando.id, { prioridad: v.prioridad, vigenteHasta: v.vigenteHasta || null })
      : this.api.crearRegla({
          zonaId: Number(v.zonaId),
          categoriaId: Number(v.categoriaId),
          organizacionId: Number(v.organizacionId),
          prioridad: v.prioridad,
          vigenteDesde: v.vigenteDesde || undefined,
          vigenteHasta: v.vigenteHasta || undefined,
        });
    this.accion.ejecutar(peticion, this.formulario, () => {
      this.nueva();
      this.reglas.reload();
    });
  }

  protected cambiarActiva(r: Regla): void {
    this.accion.ejecutar(this.api.actualizarRegla(r.id, { activa: !r.activa }), null, () => this.reglas.reload());
  }
}
