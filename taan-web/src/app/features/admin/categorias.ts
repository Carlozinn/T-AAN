import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AdministradorService, Categoria } from '@taan/comun/api';
import { Accion } from '../../compartido/accion';
import { agruparCategorias } from '../../compartido/categorias';
import { ErrorCampo } from '../../compartido/error-campo';

/** Categorías y subcategorías (CU-14): la subcategoría es una categoría con categoría padre. */
@Component({
  selector: 'taan-categorias',
  imports: [ReactiveFormsModule, NgTemplateOutlet, ErrorCampo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Categorías</h1>
    @if (accion.error(); as mensaje) {
      <p class="aviso-error" role="alert">{{ mensaje }}</p>
    }
    @if (accion.listo()) {
      <p class="aviso-exito" role="status">Cambios guardados.</p>
    }

    <section class="tarjeta seccion" aria-labelledby="titulo-form-cat">
      <h2 id="titulo-form-cat">{{ editando() ? 'Renombrar ' + editando()!.nombre : 'Nueva categoría o subcategoría' }}</h2>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
        <div class="rejilla">
          <div class="campo">
            <label for="cat-nombre">Nombre</label>
            <input id="cat-nombre" formControlName="nombre" />
            <taan-error-campo [control]="formulario.controls.nombre" />
          </div>
          @if (!editando()) {
            <div class="campo">
              <label for="cat-padre">Pertenece a</label>
              <select id="cat-padre" formControlName="categoriaPadreId">
                <option value="">Es una categoría principal</option>
                @for (p of principales(); track p.categoria.id) {
                  <option [value]="p.categoria.id">{{ p.categoria.nombre }}</option>
                }
              </select>
            </div>
          }
        </div>
        <div class="acciones">
          <button class="boton" type="submit" [disabled]="accion.enviando()">{{ editando() ? 'Guardar' : 'Crear' }}</button>
          @if (editando()) {
            <button class="boton-secundario" type="button" (click)="nueva()">Cancelar</button>
          }
        </div>
      </form>
    </section>

    <ul class="arbol">
      @for (p of principales(); track p.categoria.id) {
        <li>
          <ng-container *ngTemplateOutlet="fila; context: { $implicit: p.categoria }" />
          @if (p.subcategorias.length) {
            <ul>
              @for (s of p.subcategorias; track s.id) {
                <li><ng-container *ngTemplateOutlet="fila; context: { $implicit: s }" /></li>
              }
            </ul>
          }
        </li>
      }
    </ul>

    <ng-template #fila let-c>
      <span [class.inactiva]="!c.activa">{{ c.nombre }}</span>
      @if (!c.activa) {
        <span class="insignia">Inactiva</span>
      }
      <button class="boton-enlace" type="button" (click)="editar(c)">Renombrar</button>
      <button class="boton-enlace" type="button" (click)="cambiarActiva(c)">{{ c.activa ? 'Desactivar' : 'Activar' }}</button>
    </ng-template>
  `,
  styles: `
    .arbol, .arbol ul { list-style: none; display: grid; gap: 0.4rem; }
    .arbol { padding: 0; }
    .arbol ul { padding-left: 1.5rem; margin-top: 0.4rem; }
    .arbol button { margin-left: 0.75rem; }
    .inactiva { color: var(--color-suave); }
  `,
})
export class Categorias {
  private readonly api = inject(AdministradorService);
  protected readonly categorias = rxResource({ stream: () => this.api.listarCategorias() });
  protected readonly principales = computed(() => agruparCategorias(this.categorias.value() ?? []));
  protected readonly editando = signal<Categoria | null>(null);
  protected readonly accion = new Accion();

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    categoriaPadreId: [''],
  });

  protected editar(c: Categoria): void {
    this.editando.set(c);
    this.formulario.reset({ nombre: c.nombre, categoriaPadreId: '' });
  }

  protected nueva(): void {
    this.editando.set(null);
    this.formulario.reset();
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { nombre, categoriaPadreId } = this.formulario.getRawValue();
    const editando = this.editando();
    const peticion = editando
      ? this.api.actualizarCategoria(editando.id, { nombre })
      : this.api.crearCategoria({ nombre, categoriaPadreId: categoriaPadreId ? Number(categoriaPadreId) : undefined });
    this.accion.ejecutar(peticion, this.formulario, () => {
      this.nueva();
      this.categorias.reload();
    });
  }

  protected cambiarActiva(c: Categoria): void {
    this.accion.ejecutar(this.api.actualizarCategoria(c.id, { activa: !c.activa }), null, () => this.categorias.reload());
  }
}
